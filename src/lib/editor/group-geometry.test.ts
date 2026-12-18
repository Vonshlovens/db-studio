import { expect, it } from 'vitest';
import type { Table } from '$lib/types';
import { groupFrames } from './group-geometry';

const group = { id: 'sales', name: 'Sales', tableIds: ['orders', 'items'] };
const tables = [
	{ id: 'orders', position: { x: -50, y: 100 }, columns: [{}] },
	{ id: 'items', position: { x: 550, y: 160 }, columns: [{}, {}, {}] },
	{ id: 'users', position: { x: 250, y: 310 }, columns: [{}] }
] as Table[];

it('fits a label and padding around members of different heights, including negative positions', () => {
	expect(groupFrames([group], tables)).toEqual([{ group, frame: { x: -66, y: 60, width: 852, height: 244 } }]);
});

it('splits a frame when an unrelated table enters it, without changing the group drag target', () => {
	const moved = tables.map(t => t.id === 'users' ? { ...t, position: { x: 250, y: 100 } } : t);
	expect(groupFrames([group], moved)).toEqual([
		{ group, frame: { x: -66, y: 60, width: 252, height: 128 } },
		{ group, frame: { x: 534, y: 120, width: 252, height: 184 } }
	]);
});
