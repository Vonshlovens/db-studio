import * as env from '$app/env/private';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (env.BROWSER_ONLY) redirect(303, '/browse');
};
