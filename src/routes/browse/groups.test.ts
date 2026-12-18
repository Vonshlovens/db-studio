import { expect, it } from 'vitest';
import { palette, restoreGroups, saveGroup } from './groups';

const sales = { id: '1', name: 'Sales', color: palette.Blue, tableIds: ['orders', 'items'] };
const stock = { id: '2', name: 'Stock', color: palette.Teal, tableIds: ['products'] };

it('moves members on create, releases unchecked members on edit and drops empty groups', () => {
	const next = saveGroup([sales], { ...stock, tableIds: ['items', 'products'] });
	expect(next).toEqual([{ ...sales, tableIds: ['orders'] }, { ...stock, tableIds: ['items', 'products'] }]);
	const edited = { ...stock, name: 'Catalog', color: palette.Purple, tableIds: ['orders', 'products'] };
	expect(saveGroup(next, edited)).toEqual([edited]);
	expect(sales.tableIds).toEqual(['orders', 'items']);
});

it('restores only visible, unique members and valid groups from browser preferences', () => {
	const saved = [null, { ...stock, color: 'invalid' }, { ...sales, tableIds: ['orders', 'orders', 'gone'] },
		{ ...stock, tableIds: ['orders', 'products'] }, { id: '3', name: 'Old', color: palette.Red, tableIds: ['gone'] }];
	expect(restoreGroups(saved, ['products', 'orders'])).toEqual([{ ...sales, tableIds: ['orders'] }, stock]);
	expect(restoreGroups(saved, [])).toEqual([]);
});
