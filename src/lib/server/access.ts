import { dev } from '$app/env';
import * as env from '$app/env/private';
import { isRedirect, redirect, type RequestEvent } from '@sveltejs/kit';
import * as oidc from 'openid-client';
import { jwtVerify, SignJWT } from 'jose';

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const session = '__Host-studio';
const flow = '__Host-studio-login';
const cookie = { path: '/', secure: true, httpOnly: true, sameSite: 'lax' } as const;
const deny = (status: number) => new Response(status === 503 ? 'Access configuration incomplete' : 'Access denied', { status });

function ids(value = '') {
	return value.split(',').map(id => id.trim().toLowerCase()).filter(Boolean);
}

function loginDestination(path: unknown) {
	return path === '/browse' || path === '/settings' ? path : '/';
}

export function allowed(claims: oidc.IDToken, tenant: string, users: string[], groups: string[]) {
	return claims.tid === tenant && typeof claims.oid === 'string' && uuid.test(claims.oid) &&
		(users.includes(claims.oid.toLowerCase()) ||
			(Array.isArray(claims.groups) && claims.groups.some(id => typeof id === 'string' && groups.includes(id.toLowerCase()))));
}

let provider: oidc.Configuration | undefined;

/** Anonymous diagram ownership is never a credential for a live database. */
export async function access(event: RequestEvent): Promise<Response | undefined> {
	const { url, cookies, locals } = event;
	const mode = env.AUTH_MODE || 'anonymous';
	locals.browse = Boolean(env.POSTGRES_HOST);
	locals.entra = mode === 'entra';
	if (mode === 'anonymous' && !locals.browse) return;
	if (mode === 'local' && dev && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
		['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(event.getClientAddress())) return;

	const tenant = env.ENTRA_TENANT_ID?.toLowerCase();
	const client = env.ENTRA_CLIENT_ID;
	const secret = env.ENTRA_CLIENT_SECRET;
	const users = ids(env.ENTRA_ALLOWED_USER_IDS);
	const groups = ids(env.ENTRA_ALLOWED_GROUP_IDS);
	const key = new TextEncoder().encode(env.SESSION_SECRET);
	if (!locals.entra || !tenant || !uuid.test(tenant) || !client || !uuid.test(client) || !secret ||
		key.length < 32 || !(users.length + groups.length) || ![...users, ...groups].every(id => uuid.test(id)) ||
		url.protocol !== 'https:' || url.origin !== env.ORIGIN) return deny(503);

	const loginOrigin = 'https://login.microsoftonline.com';
	const issuer = `${loginOrigin}/${tenant}/v2.0`;
	const callback = `${url.origin}/auth/callback`;
	const sign = (name: string, payload: Record<string, string>, seconds: number) =>
		new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuer(issuer)
			.setAudience(`${client}:${name}`).setIssuedAt().setExpirationTime(`${seconds}s`).sign(key);
	async function read(name: string) {
		const token = cookies.get(name);
		if (!token) return;
		try {
			return (await jwtVerify(token, key, { issuer, audience: `${client}:${name}`, algorithms: ['HS256'] })).payload;
		} catch { return; }
	}

	if (url.pathname === '/auth/logout' && event.request.method === 'POST') {
		if (event.request.headers.get('origin') !== url.origin) return deny(403);
		cookies.delete(session, cookie);
		cookies.delete(flow, cookie);
		redirect(303, `${loginOrigin}/${tenant}/oauth2/v2.0/logout`, { external: [loginOrigin] });
	}
	const identity = await read(session);
	if (typeof identity?.oid === 'string' && url.pathname !== '/auth/callback') {
		locals.ownerId = `entra:${tenant}:${identity.oid}`;
		return;
	}
	if (event.request.method !== 'GET' || url.pathname.startsWith('/api/') || event.isDataRequest) return deny(401);
	try {
		provider ??= await oidc.discovery(new URL(issuer), client, secret, undefined, {
			execute: [oidc.enableNonRepudiationChecks]
		});
		if (url.pathname === '/auth/callback') {
			const login = await read(flow);
			cookies.delete(flow, cookie);
			if (typeof login?.state !== 'string' || typeof login.nonce !== 'string' || typeof login.verifier !== 'string') return deny(403);
			const tokens = await oidc.authorizationCodeGrant(provider, url, {
				expectedState: login.state, expectedNonce: login.nonce, pkceCodeVerifier: login.verifier, idTokenExpected: true
			});
			const claims = tokens.claims();
			if (!claims || !allowed(claims, tenant, users, groups)) return deny(403);
			const ttl = Math.min(1800, claims.exp - Math.floor(Date.now() / 1000));
			if (ttl <= 0) return deny(403);
			cookies.set(session, await sign(session, { oid: String(claims.oid) }, ttl), { ...cookie, maxAge: ttl });
			redirect(303, loginDestination(login.destination));
		}
		const verifier = oidc.randomPKCECodeVerifier();
		const state = oidc.randomState();
		const nonce = oidc.randomNonce();
		const destination = loginDestination(url.pathname);
		cookies.set(flow, await sign(flow, { verifier, state, nonce, destination }, 300), { ...cookie, maxAge: 300 });
		redirect(303, oidc.buildAuthorizationUrl(provider, {
			redirect_uri: callback, scope: 'openid profile', state, nonce,
			code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256'
		}), { external: [loginOrigin] });
	} catch (cause) {
		if (isRedirect(cause)) throw cause;
		return deny(url.pathname === '/auth/callback' ? 403 : 503);
	}
}
