import type { Table, TableGroup } from '$lib/types';
import { tableBounds, type Bounds } from './minimap-geometry';

export function groupBounds(cards: Bounds[]): Bounds {
	const x = Math.min(...cards.map(card => card.x)) - 16;
	const y = Math.min(...cards.map(card => card.y)) - 40;
	return {
		x, y,
		width: Math.max(...cards.map(card => card.x + card.width)) + 16 - x,
		height: Math.max(...cards.map(card => card.y + card.height)) + 16 - y
	};
}

export function groupFrames(groups: TableGroup[], tables: Table[]) {
	const cards = tables.map(table => ({ id: table.id, ...tableBounds(table) }));
	return groups.flatMap(group => {
		const members = new Set(group.tableIds);
		const bounds = cards.filter(card => members.has(card.id));
		if (!bounds.length) return [];
		const frame = groupBounds(bounds);
		// Don't imply membership by drawing a frame around unrelated cards.
		const overlaps = cards.some(card => !members.has(card.id) &&
			card.x < frame.x + frame.width && card.x + card.width > frame.x &&
			card.y < frame.y + frame.height && card.y + card.height > frame.y);
		return overlaps ? bounds.map(card => ({ group, frame: groupBounds([card]) })) : [{ group, frame }];
	});
}
