import { expect, it } from 'vitest';
import { foreignKeys, relatedFilters } from './browse';

it('matches the full foreign key even when source and target columns have different orders', () => {
	const column = (name: string) => ({ id: name, name, type: 'text', constraints: {} });
	const items = { id: '1', name: 'items', position: { x: 0, y: 0 }, indexes: [], columns: ['sku', 'region'].map(column) };
	const products = { ...items, id: '2', name: 'products', columns: ['country', 'code'].map(column) };
	const keys = foreignKeys(items, [items, products], [
		{ id: 'a', type: 'many-to-one', constraintId: 'key', from: { tableId: '1', columnId: 'region' }, to: { tableId: '2', columnId: 'country' } },
		{ id: 'b', type: 'many-to-one', constraintId: 'key', from: { tableId: '1', columnId: 'sku' }, to: { tableId: '2', columnId: 'code' } }
	]);
	for (const [key] of keys) {
		expect(key.target).toBe(products);
		expect(relatedFilters(key.parts, ['12', 'CA'])).toEqual([
			{ column: 'country', operator: 'equals', value: 'CA' },
			{ column: 'code', operator: 'equals', value: '12' }
		]);
		expect(relatedFilters(key.parts, ['12', null])).toBeNull();
		expect(relatedFilters(key.parts, ['x'.repeat(201), 'CA'])).toBeNull();
	}
});
