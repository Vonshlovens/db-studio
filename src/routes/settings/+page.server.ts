import { dev } from '$app/env';
import * as env from '$app/env/private';
import type { PageServerLoad } from './$types';

function diagramStorage() {
	if (env.BROWSER_ONLY) return 'Disabled';
	const url = env.DATABASE_URL?.trim();
	if (!url) return dev ? 'Local libSQL file' : 'Not configured';
	if (url === ':memory:') return 'In-memory libSQL';
	if (url.startsWith('file:')) return 'Local libSQL file';
	if (/^(libsql|https?|wss?):\/\//i.test(url)) return 'Remote libSQL';
	return 'Unknown';
}

function postgresSettings() {
	const { POSTGRES_HOST: host, POSTGRES_DATABASE: database, POSTGRES_AUTH_MODE: auth } = env;
	const port = Number(env.POSTGRES_PORT || 5432);
	// Never echo a connection string pasted into a host or database field.
	return {
		database: !database ? 'Not configured' : /^[\p{L}\p{N}_.$ -]+$/u.test(database) ? database : 'Hidden',
		host: host?.startsWith('/') ? 'Unix socket' : host && /^[\w.:-]+$/.test(host) ? host : 'Hidden',
		port: Number.isInteger(port) && port > 0 && port <= 65535 ? port : 'Invalid port',
		authentication: auth === 'managed-identity' ? 'Managed identity' : auth === 'password' ? 'Password' : 'Not configured'
	};
}

export const load: PageServerLoad = ({ locals }) => ({
	postgres: locals.browse ? postgresSettings() : null,
	storage: diagramStorage(),
	signIn: locals.entra ? 'Microsoft Entra ID' : env.AUTH_MODE === 'local' ? 'Local development' : 'Anonymous'
});
