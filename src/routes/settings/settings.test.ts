import { beforeEach, expect, it, vi } from 'vitest';
import { load } from './+page.server';
import type { PageServerLoadEvent } from './$types';

const config = vi.hoisted(() => ({
	BROWSER_ONLY: false, AUTH_MODE: 'entra',
	DATABASE_URL: 'libsql://user:private@diagrams.example?token=private', DATABASE_AUTH_TOKEN: 'private',
	POSTGRES_HOST: 'pg.example', POSTGRES_DATABASE: 'sales', POSTGRES_PORT: '',
	POSTGRES_AUTH_MODE: 'managed-identity', POSTGRES_USER: 'private', POSTGRES_PASSWORD: 'private',
	ENTRA_CLIENT_SECRET: 'private', SESSION_SECRET: 'private'
}));
vi.mock('$app/env/private', () => config);
const defaults = { ...config };
beforeEach(() => { Object.assign(config, defaults); });

it('only sends display-safe connection details to the browser', async () => {
	const event = { locals: { browse: true, entra: true } } as PageServerLoadEvent;
	expect(await load(event)).toEqual({
		postgres: { database: 'sales', host: 'pg.example', port: 5432, authentication: 'Managed identity' },
		storage: 'Remote libSQL', signIn: 'Microsoft Entra ID'
	});
});

it('keeps connection strings out of page data even in misconfigured fields', async () => {
	config.BROWSER_ONLY = true;
	config.POSTGRES_HOST = 'postgres://user:private@pg.example/sales';
	config.POSTGRES_DATABASE = 'dbname=sales password=private';
	config.POSTGRES_PORT = '6432';
	const data = await load({ locals: { browse: true, entra: true } } as PageServerLoadEvent);
	expect(data).toMatchObject({ postgres: { host: 'Hidden', database: 'Hidden', port: 6432 }, storage: 'Disabled' });
	expect(JSON.stringify(data)).not.toContain('private');
});

it('does not expose database details in a diagrams-only workspace', async () => {
	config.AUTH_MODE = 'anonymous';
	config.DATABASE_URL = 'file:/private/diagrams.db';
	const event = { locals: { browse: false, entra: false } } as PageServerLoadEvent;
	expect(await load(event)).toEqual({ postgres: null, storage: 'Local libSQL file', signIn: 'Anonymous' });
});
