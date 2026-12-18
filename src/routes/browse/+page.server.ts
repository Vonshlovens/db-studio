import { createHash } from 'node:crypto';
import * as env from '$app/env/private';
import { error, isHttpError } from '@sveltejs/kit';
import { catalog } from '$lib/server/postgres';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.browse) error(404, 'Database browsing is not configured.');
	try {
		const map = await catalog(url.searchParams.get('schema'));
		// Scope local preferences without exposing connection or account identifiers.
		const scope = [env.POSTGRES_HOST, env.POSTGRES_PORT, env.POSTGRES_DATABASE, env.POSTGRES_USER,
			map.schema, locals.entra ? locals.ownerId : 'local'];
		return { ...map, mapKey: createHash('sha256').update(JSON.stringify(scope)).digest('hex') };
	} catch (cause) {
		if (isHttpError(cause)) throw cause;
		error(503, 'Could not read the database schema. Check the connection and try again.');
	}
};
