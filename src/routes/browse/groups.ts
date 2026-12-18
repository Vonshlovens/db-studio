import type { TableGroup } from '$lib/types';

export const palette = {
	Blue: '#6480db', Teal: '#1ca48f', Purple: '#9a72d7', Orange: '#d38a3e',
	Pink: '#cf7193', Sky: '#5198bd', Green: '#76a043', Red: '#d65d56'
};

export function restoreGroups(value: unknown, tableIds: string[]): TableGroup[] {
	if (!Array.isArray(value)) return [];
	const available = new Set(tableIds);
	const groups: TableGroup[] = [];
	for (const group of value) {
		if (typeof group?.id !== 'string' || !group.id || typeof group.name !== 'string' || !group.name.trim() ||
			!Object.values(palette).includes(group.color) || !Array.isArray(group.tableIds) ||
			groups.some(g => g.id === group.id || g.name.toLowerCase() === group.name.trim().toLowerCase())) continue;
		const members = group.tableIds.filter((id: string) => available.delete(id));
		if (members.length) groups.push({ id: group.id, name: group.name.trim(), color: group.color, tableIds: members });
	}
	return groups;
}

export function saveGroup(groups: TableGroup[], edited: TableGroup): TableGroup[] {
	const members = new Set(edited.tableIds);
	const next = groups.map(group => group.id === edited.id ? edited : {
		...group, tableIds: group.tableIds.filter(id => !members.has(id))
	});
	if (!groups.some(group => group.id === edited.id)) next.push(edited);
	return next.filter(group => group.tableIds.length);
}
