import type { Handle } from '@sveltejs/kit/hooks';
import * as env from '$app/env/private';
import { access } from '$lib/server/access';

const OWNER_COOKIE = 'db-studio-owner';
const OWNER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const handle: Handle = async ({ event, resolve }) => {
	if (event.url.pathname === '/api/health') return resolve(event);
	if (env.BROWSER_ONLY) {
		const route = event.route.id;
		if (route !== '/' && route !== '/browse' && route !== '/api/browse' && route !== '/settings' &&
			event.url.pathname !== '/auth/callback' && event.url.pathname !== '/auth/logout') {
			return new Response('Not found', { status: 404 });
		}
		if (!env.POSTGRES_HOST) return new Response('Browser configuration incomplete', { status: 503 });
	}
	const gate = await access(event);
	if (gate) return gate;
	if (event.locals.browse || event.locals.entra) {
		event.setHeaders({ 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' });
	}
	if (event.locals.entra || env.BROWSER_ONLY) return resolve(event);
	const cookieOwnerId = event.cookies.get(OWNER_COOKIE);
	const ownerId =
		cookieOwnerId && UUID_PATTERN.test(cookieOwnerId) ? cookieOwnerId : crypto.randomUUID();

	event.locals.ownerId = ownerId;

	if (ownerId !== cookieOwnerId) {
		event.cookies.set(OWNER_COOKIE, ownerId, {
			httpOnly: true,
			sameSite: 'lax',
			secure: event.url.protocol === 'https:',
			path: '/',
			maxAge: OWNER_COOKIE_MAX_AGE
		});
	}

	return resolve(event);
};
