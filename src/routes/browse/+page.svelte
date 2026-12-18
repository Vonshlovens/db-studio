<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { Filter, RowQuery } from '$lib/browse';
	import { Database, LockKeyhole, Network, Table2, Columns3, Search, ArrowUpRight, Minus, Plus, RotateCcw, FolderPlus, ChevronRight, Pencil, Scan, Settings } from '@lucide/svelte';
	import Canvas from '$lib/components/Canvas.svelte';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { arrangeTables, type Arrangement } from '$lib/editor/auto-layout';
	import { groupBounds } from '$lib/editor/group-geometry';
	import { tableBounds } from '$lib/editor/minimap-geometry';
	import type { TableGroup } from '$lib/types';
	import { restoreGroups } from './groups';
	import ArrangeMenu from './ArrangeMenu.svelte';
	import GroupDialog from './GroupDialog.svelte';
	import Rows from './Rows.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let search = $state('');
	type View = 'map' | 'rows' | 'structure';
	const initial: RowQuery = { filters: [], sort: '', descending: false, page: 0 };
	// Keep database values in this page's memory, never in the URL or serialized history.
	const visits = new Map<string, { id: string; view: View; query: RowQuery }>();
	const remembered = new Map<string, RowQuery>();
	const visit = $derived(visits.get(page.state.browseVisit ?? ''));
	const selected = $derived(visit?.id ?? '');
	const view = $derived(visit?.view ?? 'map');
	const query = $derived(visit?.query ?? initial);
	let viewport = $state({ x: 0, y: 0, zoom: 1 });
	let positions = $state<Record<string, { x: number; y: number }>>({});
	let dialog: GroupDialog;
	let groups = $state.raw<TableGroup[]>([]);
	let collapsed = $state<Record<string, boolean>>({});
	let storageFailed = $state(false);
	const storageKey = $derived(`db-studio:groups:${data.mapKey}`);
	const membership = $derived(new Map(groups.flatMap(g => g.tableIds.map(id => [id, g] as const))));
	const tables = $derived(data.tables.map(t => ({ ...t, color: membership.get(t.id)?.color, position: positions[t.id] ?? t.position })));
	let width = $state(0);
	let height = $state(0);
	const active = $derived(tables.find(t => t.id === selected));
	const term = $derived(search.trim().toLowerCase());
	const matches = $derived(data.tables.flatMap(table => {
		const columns = term ? table.columns.filter(c => c.name.toLowerCase().includes(term)).map(c => c.name) : [];
		return table.name.toLowerCase().includes(term) || columns.length ? [{ table, columns }] : [];
	}));
	const sections = $derived([...groups, undefined].map(group => ({
		group, members: matches.filter(({ table }) => membership.get(table.id) === group)
	})).filter(section => section.members.length));

	$effect(() => {
		try {
			groups = restoreGroups(JSON.parse(localStorage.getItem(storageKey) ?? '[]'), data.tables.map(t => t.id));
			storageFailed = false;
		} catch {
			groups = [];
			storageFailed = true;
		}
	});

	function updateGroups(next: TableGroup[]) {
		groups = next;
		try {
			localStorage.setItem(storageKey, JSON.stringify(groups));
			storageFailed = false;
		} catch {
			storageFailed = true;
		}
	}

	function focusGroup(group: TableGroup) {
		const frame = groupBounds(tables.filter(t => membership.get(t.id) === group).map(tableBounds));
		const zoom = Math.max(0.1, Math.min(1, (width - 48) / frame.width, (height - 48) / frame.height));
		viewport = { zoom, x: width / 2 - (frame.x + frame.width / 2) * zoom, y: height / 2 - (frame.y + frame.height / 2) * zoom };
	}

	let arrangement = $state<Arrangement>('LR');
	let gap = $state(80);
	let previous = $state.raw<{
		positions: typeof positions;
		viewport: typeof viewport;
		arrangement: Arrangement;
		gap: number;
	} | null>(null);

	function arrange(layout: Arrangement, spacing: number) {
		const next = arrangeTables(tables, data.relations, layout, spacing, width, height);
		// Reapplying an unchanged layout must not discard the last manual arrangement.
		if (layout === arrangement && spacing === gap && viewport.zoom === next.viewport.zoom &&
			viewport.x === next.viewport.x && viewport.y === next.viewport.y &&
			tables.every(({ id, position }) => position.x === next.positions[id].x && position.y === next.positions[id].y)) return;

		previous = { positions, viewport, arrangement, gap };
		arrangement = layout;
		gap = spacing;
		positions = next.positions;
		viewport = next.viewport;
	}

	function undoArrange() {
		if (!previous) return;
		({ positions, viewport, arrangement, gap } = previous);
		previous = null;
	}

	function resetView() {
		viewport = { x: 0, y: 0, zoom: 1 };
		positions = {};
		previous = null;
	}

	$effect(() => {
		if (selected) remembered.set(selected, query);
	});

	function navigate(next: View, id = selected, rows = query) {
		if (next === view && id === selected && rows === query) return;
		const browseVisit = crypto.randomUUID();
		visits.set(browseVisit, { id, view: next, query: rows });
		void goto(page.url.href, { shallow: true, state: { browseVisit } });
	}

	function open(id: string, filters?: Filter[]) {
		navigate('rows', id, filters ? { ...initial, filters } : remembered.get(id) ?? initial);
	}

	function zoom(factor: number, x: number, y: number) {
		const scale = Math.max(0.1, Math.min(3, viewport.zoom * factor));
		const ratio = scale / viewport.zoom;
		viewport = { x: x - (x - viewport.x) * ratio, y: y - (y - viewport.y) * ratio, zoom: scale };
	}
</script>

<svelte:head><title>Browse · DB Studio</title></svelte:head>
<div class="flex h-dvh flex-col text-sm">
	<header class="flex items-center gap-1 border-b px-4 py-3 sm:gap-3">
		<a href="/" aria-label="DB Studio home" class="flex shrink-0 items-center gap-2 font-semibold tracking-tight"><span class="rounded-lg bg-indigo-600 p-2 text-white"><Database size={18} /></span><span class:hidden={data.entra} class="sm:inline">DB Studio</span></a>
		<span class="hidden text-muted-foreground sm:block">/</span>
		<span class="hidden truncate sm:block">PostgreSQL{data.schemas.length === 1 ? ` · ${data.schema}` : ''}</span>
		<span class="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"><LockKeyhole size={13} />Read only</span>
		{#if data.entra}<form method="POST" action="/auth/logout"><Button type="submit" variant="ghost">Sign out</Button></form>{/if}
		<Button href="/settings" variant="ghost" size="icon" aria-label="Settings" title="Settings"><Settings /></Button>
		<ThemeToggle />
	</header>
	<div class="flex min-h-0 flex-1 flex-col sm:flex-row">
		<aside class="grid shrink-0 grid-cols-[auto_1fr] gap-3 border-b bg-muted/30 p-3 sm:flex sm:w-60 sm:flex-col sm:border-r sm:border-b-0">
			{#if data.schemas.length > 1}
				<label class="col-span-2 flex items-center gap-3 px-2 text-xs font-medium text-muted-foreground">
					Schema
					<select class="h-9 min-w-0 flex-1 truncate rounded-md border bg-background px-2 text-sm text-foreground shadow-sm"
						value={data.schema} onchange={event => location.assign(`/browse?schema=${encodeURIComponent(event.currentTarget.value)}`)}>
						{#each data.schemas as schema}<option value={schema}>{schema}</option>{/each}
					</select>
				</label>
			{/if}
			<Button variant="ghost" aria-current={view === 'map' ? 'page' : undefined} class="justify-start aria-[current=page]:bg-indigo-500/10 aria-[current=page]:text-indigo-700 dark:aria-[current=page]:text-indigo-300" onclick={() => navigate('map')}><Network /> Schema map</Button>
			<div class="relative min-w-0"><Search class="absolute top-2.5 left-3 size-4 text-muted-foreground"/><Input type="search" class="bg-background pl-9" placeholder="Find table or column" aria-label="Find table or column" bind:value={search} /></div>
			<div class="hidden justify-between px-2 text-xs font-medium text-muted-foreground sm:flex">Tables and views <span>{matches.length}</span></div>
			{#if storageFailed}<p role="status" class="col-span-2 px-2 text-xs text-muted-foreground">Browser storage unavailable. Group changes last until reload.</p>{/if}
			<nav class="col-span-2 flex gap-1 overflow-auto sm:flex-col" aria-label="Tables">
				{#each sections as { group, members }}
					{@const expanded = !group || !!search || !collapsed[group.id]}
					{#if group}
						<div class="flex shrink-0 items-center rounded-md pr-1" style:background="color-mix(in oklab, {group.color} 11%, transparent)">
							<Button variant="ghost" class="min-w-0 flex-1 justify-start px-1.5 aria-expanded:bg-transparent disabled:opacity-100" aria-expanded={expanded} disabled={!!search} title={group.name} onclick={() => collapsed[group.id] = expanded}>
								<ChevronRight class={expanded ? 'rotate-90' : ''} /><span class="size-2 shrink-0 rounded-full" style:background={group.color}></span>
								<span class="truncate">{group.name}</span><span class="text-xs text-muted-foreground">{members.length}</span>
							</Button>
							{#if view === 'map'}<Button variant="ghost" size="icon-xs" aria-label="Focus {group.name}" title="Focus group" onclick={() => focusGroup(group)}><Scan /></Button>{/if}
							<Button variant="ghost" size="icon-xs" aria-label="Edit {group.name}" title="Edit group" onclick={() => dialog.show(group)}><Pencil /></Button>
						</div>
					{:else if groups.length}
						<span class="self-center px-2 py-2 text-xs font-medium text-muted-foreground sm:self-start">Ungrouped</span>
					{/if}
					{#if expanded}
						{#each members as { table: t, columns }}
							<Button class="h-auto min-h-9 justify-start py-2 text-left aria-[current=page]:bg-indigo-500/10 {group ? 'sm:pl-6' : ''}" title={[t.name, ...columns].join('\n')} aria-current={active?.id === t.id && view !== 'map' ? 'page' : undefined} variant="ghost" onclick={() => open(t.id)}>
								<Table2 color={group?.color ?? 'var(--muted-foreground)'}/>
								<span class="min-w-0"><span class="block truncate">{t.name}</span>
									{#if columns.length}<span class="block truncate font-mono text-xs text-muted-foreground">{columns.join(', ')}</span>{/if}
								</span>
							</Button>
						{/each}
					{/if}
				{:else}<p class="px-2 text-muted-foreground">No tables or columns found</p>{/each}
			</nav>
		</aside>
		<main class="flex min-h-0 min-w-0 flex-1 flex-col">
			<div class="flex flex-wrap items-center gap-3 border-b px-5 py-3">
				<h1 class="mr-auto truncate text-base font-semibold {view === 'map' ? 'max-md:sr-only' : ''}">{view === 'map' ? 'Schema map' : active?.name}</h1>
				{#if view === 'map'}
					<span class="hidden text-xs text-muted-foreground lg:block">Select a table to browse rows</span>
					<Button variant="outline" size="sm" class="max-md:mr-auto" disabled={!tables.length} onclick={() => dialog.show()}><FolderPlus /> New group</Button>
					{#if tables.length}
						<ArrangeMenu {arrangement} {gap} onArrange={arrange} onUndo={previous ? undoArrange : undefined} />
					{/if}
					<div class="flex items-center gap-1 rounded-lg border p-0.5">
						<Button variant="ghost" size="icon-sm" aria-label="Zoom out" onclick={() => zoom(0.8, width/2, height/2)}><Minus /></Button>
						<span class="w-11 text-center text-xs tabular-nums">{Math.round(viewport.zoom*100)}%</span>
						<Button variant="ghost" size="icon-sm" aria-label="Zoom in" onclick={() => zoom(1.25, width/2, height/2)}><Plus /></Button>
						<Button variant="ghost" size="icon-sm" aria-label="Reset view" title="Reset view" onclick={resetView}><RotateCcw /></Button>
					</div>
				{:else}
					<Button variant={view === 'rows' ? 'secondary' : 'ghost'} size="sm" onclick={() => navigate('rows')}><Table2 /> Rows</Button>
					<Button variant={view === 'structure' ? 'secondary' : 'ghost'} size="sm" onclick={() => navigate('structure')}><Columns3 /> Structure</Button>
				{/if}
			</div>
			{#if !tables.length}
				<p class="m-auto p-6 text-muted-foreground">No readable tables or views in {data.schema}.</p>
			{:else if view === 'map'}
				<div class="min-h-0 flex-1" bind:clientWidth={width} bind:clientHeight={height}>
					<Canvas {tables} relations={data.relations} {viewport} selectedTableId={selected}
						{groups} onEditGroup={group => dialog.show(group)}
						onPan={(dx,dy) => { viewport.x += dx; viewport.y += dy; }} onZoom={zoom}
						onTableMove={(id, position) => positions[id] = position} onOpenTable={open} />
				</div>
			{:else if active}
				<div class="min-h-0 flex-1 flex-col" class:flex={view === 'rows'} class:hidden={view !== 'rows'}>
					{#key active.id}
						<Rows schema={data.schema} table={active} {tables} relations={data.relations} {query}
							onOpen={open} onChange={rows => navigate('rows', selected, rows)} />
					{/key}
				</div>
				{#if view === 'structure'}
				<div class="overflow-auto p-5">
					<table class="w-full text-left">
						<thead class="bg-muted text-xs"><tr><th>Column</th><th>Type</th><th>Nullable</th><th>Key</th></tr></thead>
						<tbody>
							{#each active.columns as col}
								<tr class="border-b"><td class="font-medium">{col.name}</td><td class="font-mono text-xs">{col.type}</td><td>{col.constraints.notNull ? 'No' : 'Yes'}</td>
								<td>{col.constraints.pk ? 'Primary' : ''}
									{#each data.relations.filter(r => r.from.tableId === active?.id && r.from.columnId === col.id) as r}
										{@const target = tables.find(t => t.id === r.to.tableId)}
										<Button variant="link" size="sm" onclick={() => open(r.to.tableId)}>{target?.name}.{target?.columns.find(c => c.id === r.to.columnId)?.name}<ArrowUpRight /></Button>
									{/each}
								</td></tr>
							{/each}
						</tbody>
					</table>
					<h2 class="mt-6 mb-2 font-semibold">Indexes</h2>
					{#each active.indexes as index}<p class="py-1 font-mono text-xs">{index.name}</p>{:else}None{/each}
				</div>
				{/if}
			{/if}
		</main>
	</div>
</div>
<GroupDialog bind:this={dialog} tables={data.tables} {groups} {membership} onchange={updateGroups} />

<style>
	th, td { padding: 0.75rem; }
</style>
