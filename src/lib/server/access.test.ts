import { afterEach, expect, it, vi } from 'vitest';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import type { RequestEvent } from '@sveltejs/kit';
import { access } from './access';

const config = vi.hoisted(() => ({
	AUTH_MODE: 'entra', ORIGIN: 'https://studio.example', POSTGRES_HOST: 'db.example',
	ENTRA_TENANT_ID: crypto.randomUUID(), ENTRA_CLIENT_ID: crypto.randomUUID(),
	ENTRA_ALLOWED_USER_IDS: crypto.randomUUID(), ENTRA_ALLOWED_GROUP_IDS: crypto.randomUUID(),
	ENTRA_CLIENT_SECRET: crypto.randomUUID(), SESSION_SECRET: crypto.randomUUID()
}));
vi.mock('$app/env/private', () => config);
vi.mock('$app/env', () => ({ dev: false }));
afterEach(() => vi.unstubAllGlobals());

function browser() {
	const jar = new Map<string, string>();
	return (path: string) => {
		const url = new URL(path, config.ORIGIN);
		return { url, request: new Request(url), cookies: jar, locals: {} } as unknown as RequestEvent;
	};
}

it.each(['anonymous', 'local', 'typo'])('rejects production browsing in %s mode', async mode => {
	config.AUTH_MODE = mode;
	try {
		expect((await access(browser()('/api/browse')))?.status).toBe(503);
	} finally { config.AUTH_MODE = 'entra'; }
});

it('does not accept anonymous diagram ownership as a session', async () => {
	const event = browser()('/api/diagrams');
	event.cookies.set('db-studio-owner', config.ENTRA_ALLOWED_USER_IDS, { path: '/' });
	expect((await access(event))?.status).toBe(401);
});

it('checks a signed OIDC callback, tenant and allowlist before issuing an owner session', async () => {
	const issuer = `https://login.microsoftonline.com/${config.ENTRA_TENANT_ID}/v2.0`;
	const { publicKey, privateKey } = await generateKeyPair('RS256');
	const jwk = await exportJWK(publicKey);
	let claims: Record<string, unknown> = {};
	vi.stubGlobal('fetch', async (url: string | URL) => {
		if (String(url).endsWith('/.well-known/openid-configuration')) return Response.json({
			issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`, jwks_uri: `${issuer}/keys`
		});
		if (String(url) === `${issuer}/keys`) return Response.json({ keys: [{ ...jwk, kid: 'test' }] });
		if (String(url) !== `${issuer}/token`) throw new Error('Unexpected network request');
		const token = await new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'test' })
			.setIssuer(issuer).setAudience(config.ENTRA_CLIENT_ID).setSubject('test')
			.setIssuedAt().setExpirationTime('5m').sign(privateKey);
		return Response.json({ token_type: 'Bearer', access_token: 'test', id_token: token });
	});
	const other = crypto.randomUUID();
	for (const [destination, oid, tid, groups, accepted] of [
		['/browse', config.ENTRA_ALLOWED_USER_IDS, config.ENTRA_TENANT_ID, [], true],
		['/settings', other, config.ENTRA_TENANT_ID, [config.ENTRA_ALLOWED_GROUP_IDS], true],
		['/settings', other, config.ENTRA_TENANT_ID, [], false],
		['/browse', config.ENTRA_ALLOWED_USER_IDS, other, [], false]
	] as const) {
		const event = browser();
		const redirect = await access(event(destination)).catch(e => e);
		expect(redirect.status).toBe(303);
		const params = new URL(redirect.location).searchParams;
		expect(params.get('code_challenge_method')).toBe('S256');
		claims = { oid, tid, groups, nonce: params.get('nonce') };
		const callback = event(`/auth/callback?code=fake&state=${params.get('state')}`);
		const response = await access(callback).catch(e => e);
		expect(response.status).toBe(accepted ? 303 : 403);
		if (accepted) expect(response.location).toBe(destination);
		const api = event('/api/browse');
		expect((await access(api))?.status).toBe(accepted ? undefined : 401);
		if (accepted) expect(api.locals.ownerId).toBe(`entra:${tid}:${oid}`);
	}
});
