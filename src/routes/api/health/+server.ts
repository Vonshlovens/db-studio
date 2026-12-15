import { json } from '@sveltejs/kit';
import * as env from '$app/env/private';
import type { RequestHandler } from './$types';
import { errorBody } from '$lib/server/diagrams/http';

export const GET: RequestHandler = async () => {
	if (env.BROWSER_ONLY) return json({ status: 'ok' });
	try {
		const { getDatabaseClient } = await import('$lib/server/db/client');
		await getDatabaseClient().execute('SELECT 1');
		return json({ status: 'ok' });
	} catch (error) {
		console.error('Database health check failed', error);
		return json(errorBody('database_unavailable', 'Database unavailable'), { status: 503 });
	}
};
