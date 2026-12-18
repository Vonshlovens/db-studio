import { expect, it, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import { handle } from './hooks.server';
import { GET } from './routes/api/health/+server';

vi.mock('$app/env/private', () => ({ BROWSER_ONLY: true, POSTGRES_HOST: 'db.example' }));
vi.mock('$lib/server/access', () => ({ access: async () => undefined }));
vi.mock('$lib/server/db/client', () => { throw new Error('Unexpected diagram store import'); });

it.each(['/diagrams/[id]', '/api/diagrams', '/api/diagrams/[id]'])(
	'blocks the matched diagram route %s even with a valid session', async id => {
		const event = {
			url: new URL(id.replace('[id]', 'example'), 'https://studio.example'),
			route: { id }, locals: { entra: true }, setHeaders: vi.fn()
		} as unknown as RequestEvent;
		const resolve = vi.fn();
		expect((await handle({ event, resolve })).status).toBe(404);
		expect(resolve).not.toHaveBeenCalled();
	}
);

it('serves settings with the same private caching policy as the browser', async () => {
	const event = {
		url: new URL('https://studio.example/settings'), route: { id: '/settings' },
		locals: { entra: true, browse: true }, setHeaders: vi.fn()
	} as unknown as RequestEvent;
	const response = await handle({ event, resolve: async () => new Response() });
	expect(response.status).toBe(200);
	expect(event.setHeaders).toHaveBeenCalledWith(expect.objectContaining({ 'cache-control': 'private, no-store' }));
});

it('serves liveness without loading diagram storage', async () => {
	const response = await GET({} as Parameters<typeof GET>[0]);
	expect(response.status).toBe(200);
	expect(await response.json()).toEqual({ status: 'ok' });
});
