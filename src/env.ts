import { defineEnvVars } from '@sveltejs/kit/env';

const optional = { schema: (value: string | undefined) => value };

export const variables = defineEnvVars({
	DATABASE_URL: optional,
	DATABASE_AUTH_TOKEN: optional,
	ORIGIN: optional,
	BROWSER_ONLY: { schema: (value: string | undefined) => {
		if (value && value !== 'true' && value !== 'false') throw new Error('BROWSER_ONLY must be true or false');
		return value === 'true';
	} },
	AUTH_MODE: optional,
	ENTRA_TENANT_ID: optional,
	ENTRA_CLIENT_ID: optional,
	ENTRA_CLIENT_SECRET: optional,
	ENTRA_ALLOWED_USER_IDS: optional,
	ENTRA_ALLOWED_GROUP_IDS: optional,
	SESSION_SECRET: optional,
	POSTGRES_AUTH_MODE: optional,
	POSTGRES_HOST: optional,
	POSTGRES_PORT: optional,
	POSTGRES_DATABASE: optional,
	POSTGRES_SCHEMA: optional,
	POSTGRES_SCHEMAS: optional,
	POSTGRES_USER: optional,
	POSTGRES_PASSWORD: optional,
	POSTGRES_IDENTITY_CLIENT_ID: optional
});
