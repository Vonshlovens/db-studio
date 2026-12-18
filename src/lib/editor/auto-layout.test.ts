import { describe, expect, it } from 'vitest';
import type { Relation, Table } from '$lib/types';
import { arrangeTables } from './auto-layout';
import { getTableHeight, TABLE_WIDTH } from './table-geometry';

function table(id: string, columns = 3): Table {
	return {
		id, name: id, position: { x: -100, y: 200 }, indexes: [],
		columns: Array.from({ length: columns }, (_, i) => ({
			id: String(i), name: `col${i}`, type: 'int', constraints: {}
		}))
	};
}

function fk(child: string, parent: string, column = '1'): Relation {
	return {
		id: `${child}-${parent}-${column}`, type: 'many-to-one',
		from: { tableId: child, columnId: column }, to: { tableId: parent, columnId: '0' }
	};
}

describe('schema map auto arrange', () => {
	it('follows foreign keys from referenced tables to children in either direction', () => {
		const tables = [table('items'), table('orders', 12), table('users')];
		const relations = [fk('items', 'orders'), fk('orders', 'users')];
		const horizontal = arrangeTables(tables, relations, 'LR', 80, 900, 600).positions;
		expect(horizontal.orders.x - horizontal.users.x).toBe(TABLE_WIDTH + 80);
		expect(horizontal.items.x - horizontal.orders.x).toBe(TABLE_WIDTH + 80);
		const vertical = arrangeTables(tables, relations, 'TB', 48, 900, 600).positions;
		expect(vertical.orders.y - vertical.users.y).toBe(getTableHeight(3) + 48);
		expect(vertical.items.y - vertical.orders.y).toBe(getTableHeight(12) + 48);
	});

	it('wraps an alphabetical grid below the tallest card without reordering the source', () => {
		const tables = [table('z'), table('b'), table('d'), table('a', 9)];
		const original = structuredClone(tables);
		const { positions } = arrangeTables(tables, [fk('a', 'z')], 'grid', 80, 700, 600);
		expect(positions).toEqual({
			a: { x: 0, y: 0 }, b: { x: 300, y: 0 },
			d: { x: 0, y: 376 }, z: { x: 300, y: 376 }
		});
		expect(tables).toEqual(original);
	});

	it.each(['LR', 'TB', 'grid'] as const)('keeps mixed components visible and separate in %s', layout => {
		const tables = [table('a', 12), table('b'), table('c'), table('d', 8), table('e'), table('view', 0)];
		const relations = [fk('a', 'b'), fk('b', 'a'), fk('c', 'c'), fk('d', 'e'), fk('d', 'e', '2')];
		const result = arrangeTables(tables, relations, layout, 48, 480, 640);
		const { positions, viewport } = result;
		const cards = tables.map(t => ({
			...positions[t.id], height: getTableHeight(t.columns.length)
		}));
		for (const [i, a] of cards.entries()) {
			for (const b of cards.slice(i + 1)) {
				expect(Math.abs(a.x - b.x) >= TABLE_WIDTH + 48 ||
					a.y + a.height + 48 <= b.y || b.y + b.height + 48 <= a.y).toBe(true);
			}
			const right = viewport.x + (a.x + TABLE_WIDTH) * viewport.zoom;
			const bottom = viewport.y + (a.y + a.height) * viewport.zoom;
			expect(right).toBeLessThan(480);
			expect(bottom).toBeLessThan(640);
			expect(right <= 288 || bottom <= 508).toBe(true); // clear of the minimap
		}
		expect(viewport.x).toBeGreaterThan(0);
		expect(viewport.y).toBeGreaterThan(0);
		const moved = tables.map(t => ({ ...t, position: positions[t.id] }));
		expect(arrangeTables(moved, relations, layout, 48, 480, 640)).toEqual(result);
	});
});
