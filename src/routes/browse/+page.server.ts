import { error, isHttpError } from '@sveltejs/kit';
import { catalog } from '$lib/server/postgres';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.browse) error(404, 'Database browsing is not configured.');
	try {
		return await catalog(url.searchParams.get('schema'));
	} catch (cause) {
		if (isHttpError(cause)) throw cause;
		error(503, 'Could not read the database schema. Check the connection and try again.');
	}
};
