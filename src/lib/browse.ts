import type { Relation, Table } from './types';

export const operators = ['contains', 'equals', 'empty', 'null'] as const;
export const filterLimit = 200;

export interface Filter {
	column: string;
	operator: typeof operators[number];
	value: string;
}

export interface RowQuery {
	filters: Filter[];
	sort: string;
	descending: boolean;
	page: number;
}

export type ForeignKeyPart = Relation & { constraintId: string };

export function foreignKeys(table: Table, tables: Table[], relations: ForeignKeyPart[]) {
	const keys = new Map<string, { target: Table; parts: { index: number; column: string }[] }>();
	for (const { from, to, constraintId } of relations) {
		if (from.tableId !== table.id) continue;
		const target = tables.find(t => t.id === to.tableId)!;
		const column = target.columns.find(c => c.id === to.columnId)!;
		const key = keys.get(constraintId) ?? { target, parts: [] };
		key.parts.push({ index: table.columns.findIndex(c => c.id === from.columnId), column: column.name });
		keys.set(constraintId, key);
	}
	return table.columns.map((_, index) => [...keys.values()].filter(key => key.parts.some(p => p.index === index)));
}

export function relatedFilters(parts: { index: number; column: string }[], row: (string | null)[]) {
	const filters: Filter[] = [];
	for (const { index, column } of parts) {
		const value = row[index];
		// Never follow just one part of a composite key or a truncated cell preview.
		if (value === null || value.length > filterLimit) return null;
		filters.push({ column, operator: value === '' ? 'empty' : 'equals', value });
	}
	return filters;
}
