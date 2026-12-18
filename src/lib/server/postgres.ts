import * as env from '$app/env/private';
import { error } from '@sveltejs/kit';
import { ManagedIdentityCredential } from '@azure/identity';
import { Pool, type PoolClient } from 'pg';
import { filterLimit, operators, type ForeignKeyPart } from '$lib/browse';
import type { Table } from '$lib/types';
import { getTableHeight } from '$lib/editor/table-geometry';

let pool: Pool | undefined;

function approvedSchemas() {
	const { POSTGRES_SCHEMA: single, POSTGRES_SCHEMAS: list } = env;
	const schemas = list ? list.split(',').map(name => name.trim()) : [single ?? ''];
	if ((single && list) || schemas.some(name => !name.trim() || /^(pg_|information_schema$)/i.test(name))) {
		error(503, 'Configure either one application schema or a list of application schemas.');
	}
	return [...new Set(schemas)];
}

function createPool() {
	const { POSTGRES_HOST: host, POSTGRES_DATABASE: database, POSTGRES_USER: user, POSTGRES_AUTH_MODE: auth } = env;
	if (!host || !database || !user) error(503, 'Configure a database connection.');
	const local = env.AUTH_MODE === 'local' && (host.startsWith('/') || ['localhost', '127.0.0.1', '::1'].includes(host));
	let password: string | (() => Promise<string>);
	if (auth === 'managed-identity' && env.AUTH_MODE === 'entra' && !host.startsWith('/')) {
		const credential = new ManagedIdentityCredential({ clientId: env.POSTGRES_IDENTITY_CLIENT_ID || undefined });
		password = async () => (await credential.getToken('https://ossrdbms-aad.database.windows.net/.default')).token;
	} else if (auth === 'password' && local) {
		password = env.POSTGRES_PASSWORD || '';
	} else {
		error(503, 'Check the PostgreSQL authentication mode.');
	}
	const result = new Pool({
		host, database, user, password, port: Number(env.POSTGRES_PORT || 5432),
		ssl: local ? false : { rejectUnauthorized: true },
		options: '-c search_path=pg_catalog -c default_transaction_read_only=on',
		max: 4, connectionTimeoutMillis: 8000, statement_timeout: 5000, idleTimeoutMillis: 15000
	});
	result.on('error', () => console.warn('PostgreSQL connection interrupted'));
	return result;
}

async function read<T>(run: (client: PoolClient) => Promise<T>) {
	pool ??= createPool();
	const client = await pool.connect();
	try {
		await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
		const value = await run(client);
		await client.query('COMMIT');
		client.release();
		return value;
	} catch (cause) {
		client.release(true);
		throw cause;
	}
}

// Use the same privilege boundary for the map and every page of rows.
const visible = `n.nspname::text = $1 AND c.relkind IN ('r','p','v','m') AND NOT c.relispartition
	AND has_schema_privilege(n.oid, 'USAGE') AND has_table_privilege(c.oid, 'SELECT')`;

export function catalog(requested: string | null) {
	const approved = approvedSchemas();
	if (requested !== null && !approved.includes(requested)) error(404, 'Schema unavailable');
	return read(async client => {
		const available = await client.query<{ name: string }>(`
			SELECT nspname::text AS name FROM pg_namespace
			WHERE nspname::text = ANY($1::text[]) AND has_schema_privilege(oid, 'USAGE')`, [approved]);
		const schemas = approved.filter(name => available.rows.some(row => row.name === name));
		const schema = requested ?? schemas[0];
		if (!schema || !schemas.includes(schema)) error(404, 'Schema unavailable');
		const { rows } = await client.query(`
			SELECT c.oid::text AS id, c.relname AS name,
				(SELECT json_agg(json_build_object('id', a.attnum::text, 'name', a.attname,
					'type', format_type(a.atttypid,a.atttypmod), 'constraints', json_build_object(
					'notNull', a.attnotnull, 'pk', EXISTS (SELECT FROM pg_constraint k WHERE k.conrelid=c.oid
					AND k.contype='p' AND a.attnum=ANY(k.conkey)))) ORDER BY a.attnum)
					FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped) AS columns,
				ARRAY(SELECT i.relname::text FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid
					WHERE x.indrelid=c.oid ORDER BY i.relname) AS indexes
			FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${visible} ORDER BY c.relname`, [schema]);
		const keys = await client.query<ForeignKeyPart>(`
			SELECT k.oid::text || ':' || p.i AS id, k.oid::text AS "constraintId", 'many-to-one' AS type,
				json_build_object('tableId', k.conrelid::text, 'columnId', k.conkey[p.i]::text) AS "from",
				json_build_object('tableId', k.confrelid::text, 'columnId', k.confkey[p.i]::text) AS "to"
			FROM pg_constraint k, generate_subscripts(k.conkey, 1) p(i)
			WHERE k.contype='f' AND k.conrelid=ANY($1::oid[]) AND k.confrelid=ANY($1::oid[])`, [rows.map(t => t.id)]);
		// Lay out referenced tables first, then their children. Keep the sidebar alphabetical.
		const children = new Set(keys.rows.map(key => key.from.tableId));
		const heights = [48,48,48];
		const tables: Table[] = rows.slice().sort((a,b) => Number(children.has(a.id)) - Number(children.has(b.id))).map(row => {
			const slot = heights.indexOf(Math.min(...heights));
			const position = { x: 48 + slot * 310, y: heights[slot] };
			heights[slot] += getTableHeight(row.columns?.length ?? 0) + 64;
			return { id: row.id, name: row.name, columns: row.columns ?? [], position,
				indexes: row.indexes.map((name: string) => ({ id: name, name, columns: [] })) };
		});
		tables.sort((a,b) => a.name.localeCompare(b.name));
		for (const key of keys.rows) {
			const column = tables.find(t => t.id === key.from.tableId)?.columns.find(c => c.id === key.from.columnId);
			if (column) column.constraints.fk = true;
		}
		return { schemas, schema, tables, relations: keys.rows };
	});
}

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

export function browse(input: unknown) {
	if (!input || typeof input !== 'object') error(400, 'Invalid request');
	const { schema, table, sort, descending, page, filters } = input as Record<string, unknown>;
	if (typeof schema !== 'string' || !approvedSchemas().includes(schema)) error(404, 'Schema unavailable');
	if (typeof table !== 'string' || typeof sort !== 'string' || typeof descending !== 'boolean' ||
		typeof page !== 'number' || !Number.isInteger(page) || page < 0 || page > 9999 ||
		!Array.isArray(filters) || filters.length > 32 || filters.some(f =>
			typeof f?.column !== 'string' || !operators.includes(f.operator) ||
			typeof f.value !== 'string' || f.value.length > filterLimit)) error(400, 'Invalid request');
	return read(async client => {
		const { rows } = await client.query<{ name: string; pk: boolean }>(`
			SELECT a.attname AS name, EXISTS (SELECT FROM pg_constraint k WHERE k.conrelid=c.oid
				AND k.contype='p' AND a.attnum=ANY(k.conkey)) AS pk
			FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid
			WHERE ${visible} AND c.relname::text=$2 AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum`,
			[schema, table]);
		if (!rows.length) error(404, 'Table unavailable');
		const names = rows.map(r => r.name);
		if (sort && !names.includes(sort)) error(400, 'Unknown column');
		const values: (number | string)[] = [page * 25];
		const conditions = filters.map(({ column, operator, value }) => {
			if (!names.includes(column)) error(400, 'Unknown column');
			const field = `${quote(column)}::text`;
			if (operator === 'null') return `${field} IS NULL`;
			if (operator === 'empty') return `${field} = ''`;
			const param = `$${values.push(value)}`;
			if (operator === 'equals') return `${field} COLLATE "C" = ${param}`;
			return `strpos(lower(${field}), lower(${param})) > 0`;
		});
		const order = rows.filter(r => r.pk && r.name !== sort).map(r => quote(r.name));
		if (sort) order.unshift(`${quote(sort)} ${descending ? 'DESC' : 'ASC'}`);
		if (!order.length) order.push(`${quote(names[0])}::text`);
		const result = await client.query<(string | null)[]>({
			rowMode: 'array',
			text: `SELECT ${names.map(n => `left(${quote(n)}::text, 1025)`).join(', ')}
				FROM ${quote(schema)}.${quote(table)}
				${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
				ORDER BY ${order.join(', ')} LIMIT 26 OFFSET $1`,
			values
		});
		return { names, rows: result.rows.slice(0,25), more: result.rows.length > 25 && page < 9999 };
	});
}
