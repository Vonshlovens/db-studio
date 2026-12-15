import { error, isHttpError, json } from '@sveltejs/kit';
import { browse } from '$lib/server/postgres';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request, url }) => {
	if (!locals.browse) error(404);
	if (request.headers.get('origin') !== url.origin) error(403);
	if (request.headers.get('content-type') !== 'application/json') error(415);
	const input = await request.json().catch(() => error(400));
	try {
		const result = await browse(input);
		if (locals.entra) console.info('Database page read', { owner: locals.ownerId, schema: input.schema, table: input.table });
		return json(result);
	} catch (cause) {
		if (isHttpError(cause)) throw cause;
		error(503, 'Unable to read rows');
	}
};
