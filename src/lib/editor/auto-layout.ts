import { graphlib, layout, type GraphLabel, type NodeLabel } from '@dagrejs/dagre';
import type { Position, Relation, Table, ViewportState } from '$lib/types';
import { MINIMAP_HEIGHT, MINIMAP_INSET, MINIMAP_WIDTH } from './minimap-geometry';
import { getTableHeight, TABLE_WIDTH } from './table-geometry';

export type Arrangement = 'LR' | 'TB' | 'grid';

function layoutBlocks(tables: Table[], relations: Relation[], arrangement: Arrangement, gap: number) {
	if (arrangement === 'grid') {
		return [...tables].sort((a, b) => a.name.localeCompare(b.name)).map(t => ({
			width: TABLE_WIDTH, height: getTableHeight(t.columns.length), cards: [{ id: t.id, x: 0, y: 0 }]
		}));
	}

	const graph = new graphlib.Graph<GraphLabel, NodeLabel>();
	for (const table of tables) {
		graph.setNode(table.id, { width: TABLE_WIDTH, height: getTableHeight(table.columns.length) });
	}

	// PostgreSQL foreign keys point from child to parent. Run the layout in reading order.
	for (const { from, to } of relations) {
		if (from.tableId !== to.tableId && graph.hasNode(from.tableId) && graph.hasNode(to.tableId)) {
			graph.setEdge(to.tableId, from.tableId, {});
		}
	}

	// Pack each connected set independently so unrelated tables don't form one long rank.
	const blocks = graphlib.alg.components(graph).map((ids) => {
		if (ids.length === 1) {
			const id = ids[0];
			return { ...graph.node(id), cards: [{ id, x: 0, y: 0 }] };
		}
		const members = new Set(ids);
		const component = graph.filterNodes(id => members.has(id));
		component.setGraph({ rankdir: arrangement, nodesep: gap, ranksep: gap });
		layout(component);
		const cards = ids.map(id => {
			const node = component.node(id);
			return { id, x: node.x! - node.width / 2, y: node.y! - node.height / 2 };
		});
		return { width: component.graph().width!, height: component.graph().height!, cards };
	});

	return blocks.sort((a, b) => b.cards.length - a.cards.length);
}

export function arrangeTables(
	tables: Table[], relations: Relation[], arrangement: Arrangement, gap: number,
	width: number, height: number
) {
	const positions: Record<string, Position> = {};
	if (!tables.length) return { positions, viewport: { x: 0, y: 0, zoom: 1 } };

	const blocks = layoutBlocks(tables, relations, arrangement, gap);
	const area = blocks.reduce((sum, b) => sum + (b.width + gap) * (b.height + gap), 0);
	const targetWidth = Math.sqrt(area * width / height);
	const rowWidth = Math.max(...blocks.map(b => b.width),
		Math.round(targetWidth / (TABLE_WIDTH + gap)) * (TABLE_WIDTH + gap) - gap);
	let x = 0, y = 0, right = 0, bottom = 0;
	for (const block of blocks) {
		if (x + block.width > rowWidth) {
			x = 0;
			y = bottom + gap;
		}
		for (const card of block.cards) positions[card.id] = { x: x + card.x, y: y + card.y };
		right = Math.max(right, x + block.width);
		bottom = Math.max(bottom, y + block.height);
		x += block.width + gap;
	}

	// Prefer centering the whole map. Only reserve a strip for the minimap if it covers a card.
	function fit(w: number, h: number): ViewportState {
		const zoom = Math.max(0.1, Math.min(1, (w - 48) / right, (h - 48) / bottom));
		return { x: (w - right * zoom) / 2, y: (h - bottom * zoom) / 2, zoom };
	}
	const viewport = fit(width, height);
	const left = width - MINIMAP_WIDTH - MINIMAP_INSET;
	const top = height - MINIMAP_HEIGHT - MINIMAP_INSET;
	const obscured = tables.some(table => {
		const card = positions[table.id];
		return viewport.x + (card.x + TABLE_WIDTH) * viewport.zoom > left - 12 &&
			viewport.y + (card.y + getTableHeight(table.columns.length)) * viewport.zoom > top - 12;
	});
	if (!obscured) return { positions, viewport };
	const beside = fit(left, height);
	const above = fit(width, top);
	return { positions, viewport: beside.zoom > above.zoom ? beside : above };
}
