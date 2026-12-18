import { expect, it, vi } from 'vitest';
import { browse, catalog } from './postgres';

const config = vi.hoisted(() => ({ POSTGRES_SCHEMA: '', POSTGRES_SCHEMAS: '' }));
vi.mock('$app/env/private', () => config);

it.each(['shop,,reports', 'shop, pg_catalog', 'information_schema', 'pg_temp_1', ''])('rejects invalid schema lists: %s', list => {
	config.POSTGRES_SCHEMAS = list;
	expect(() => catalog(null)).toThrow(expect.objectContaining({ status: 503 }));
	expect(() => browse({ schema: 'shop' })).toThrow(expect.objectContaining({ status: 503 }));
});

it.each([['shop', ''], ['', 'shop, reports']])('requires approved names for both catalog and rows (%s, %s)', (single, list) => {
	config.POSTGRES_SCHEMA = single;
	config.POSTGRES_SCHEMAS = list;
	for (const schema of ['Shop', 'private', 'shop.orders', '']) {
		expect(() => catalog(schema)).toThrow(expect.objectContaining({ status: 404 }));
		expect(() => browse({ schema })).toThrow(expect.objectContaining({ status: 404 }));
	}
	expect(() => browse({})).toThrow(expect.objectContaining({ status: 404 }));
});

it('rejects malformed filters before connecting to PostgreSQL', () => {
	config.POSTGRES_SCHEMA = 'shop';
	config.POSTGRES_SCHEMAS = '';
	const request = { schema: 'shop', table: 'orders', sort: '', descending: false, page: 0 };
	const valid = { column: 'id', operator: 'equals', value: '12' };
	for (const filters of [null, [null], [valid, { ...valid, operator: 'invalid' }],
		[{ ...valid, value: 'x'.repeat(201) }], Array(33).fill(valid)]) {
		expect(() => browse({ ...request, filters })).toThrow(expect.objectContaining({ status: 400 }));
	}
});
