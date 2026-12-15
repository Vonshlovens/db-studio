<script lang="ts">
	import { Database, LockKeyhole, Network, Table2, Columns3, Search, ArrowUpRight, Minus, Plus, RotateCcw } from '@lucide/svelte';
	import Canvas from '$lib/components/Canvas.svelte';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import Rows from './Rows.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let search = $state('');
	let selected = $state('');
	let view = $state<'map' | 'rows' | 'structure'>('map');
	let viewport = $state({ x: 0, y: 0, zoom: 1 });
	let positions = $state<Record<string, { x: number; y: number }>>({});
	const colors = ['#6480db', '#1ca48f', '#9a72d7', '#d38a3e', '#cf7193', '#5198bd'];
	const tables = $derived(data.tables.map((t, i) => ({ ...t, color: colors[i % colors.length], position: positions[t.id] ?? t.position })));
	let width = $state(0);
	let height = $state(0);
	const active = $derived(tables.find(t => t.id === selected));
	const matches = $derived(tables.filter(t => t.name.toLowerCase().includes(search.toLowerCase())));

	function open(id: string) {
		selected = id;
		view = 'rows';
	}

	function zoom(factor: number, x: number, y: number) {
		const scale = Math.max(0.1, Math.min(3, viewport.zoom * factor));
		const ratio = scale / viewport.zoom;
		viewport = { x: x - (x - viewport.x) * ratio, y: y - (y - viewport.y) * ratio, zoom: scale };
	}
</script>

<svelte:head><title>Browse · DB Studio</title></svelte:head>
<div class="flex h-dvh flex-col text-sm">
	<header class="flex items-center gap-3 border-b px-4 py-3">
		<a href="/" class="flex items-center gap-2 font-semibold tracking-tight"><span class="rounded-lg bg-indigo-600 p-2 text-white"><Database size={18} /></span> DB Studio</a>
		<span class="hidden text-muted-foreground sm:block">/</span>
		<span class="hidden truncate sm:block">PostgreSQL{data.schemas.length === 1 ? ` · ${data.schema}` : ''}</span>
		<span class="ml-auto flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"><LockKeyhole size={13} />Read only</span>
		{#if data.entra}<form method="POST" action="/auth/logout"><Button type="submit" variant="ghost">Sign out</Button></form>{/if}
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
			<Button variant="ghost" aria-current={view === 'map' ? 'page' : undefined} class="justify-start aria-[current=page]:bg-indigo-500/10 aria-[current=page]:text-indigo-700 dark:aria-[current=page]:text-indigo-300" onclick={() => view = 'map'}><Network /> Schema map</Button>
			<div class="relative"><Search class="absolute top-2.5 left-3 size-4 text-muted-foreground"/><Input class="bg-background pl-9" placeholder="Find a table" aria-label="Find a table" bind:value={search} /></div>
			<div class="hidden justify-between px-2 text-xs font-medium text-muted-foreground sm:flex">Tables and views <span>{matches.length}</span></div>
			<nav class="col-span-2 flex gap-1 overflow-auto sm:flex-col" aria-label="Tables">
				{#each matches as t}
					<Button class="justify-start aria-[current=page]:bg-indigo-500/10" title={t.name} aria-current={active?.id === t.id && view !== 'map' ? 'page' : undefined} variant="ghost" onclick={() => open(t.id)}><Table2 class="shrink-0" color={t.color}/><span class="truncate">{t.name}</span></Button>
				{:else}<p class="px-2 text-muted-foreground">No tables found</p>{/each}
			</nav>
		</aside>
		<main class="flex min-h-0 min-w-0 flex-1 flex-col">
			<div class="flex flex-wrap items-center gap-3 border-b px-5 py-3">
				<h1 class="mr-auto truncate text-base font-semibold">{view === 'map' ? 'Schema map' : active?.name}</h1>
				{#if view === 'map'}
					<span class="hidden text-xs text-muted-foreground md:block">Select a table to browse rows</span>
					<div class="flex items-center gap-1 rounded-lg border p-0.5">
						<Button variant="ghost" size="icon-sm" aria-label="Zoom out" onclick={() => zoom(0.8, width/2, height/2)}><Minus /></Button>
						<span class="w-11 text-center text-xs tabular-nums">{Math.round(viewport.zoom*100)}%</span>
						<Button variant="ghost" size="icon-sm" aria-label="Zoom in" onclick={() => zoom(1.25, width/2, height/2)}><Plus /></Button>
						<Button variant="ghost" size="icon-sm" aria-label="Reset view" title="Reset view" onclick={() => { viewport = { x: 0, y: 0, zoom: 1 }; positions = {}; }}><RotateCcw /></Button>
					</div>
				{:else}
					<Button variant={view === 'rows' ? 'secondary' : 'ghost'} size="sm" onclick={() => view = 'rows'}><Table2 /> Rows</Button>
					<Button variant={view === 'structure' ? 'secondary' : 'ghost'} size="sm" onclick={() => view = 'structure'}><Columns3 /> Structure</Button>
				{/if}
			</div>
			{#if !tables.length}
				<p class="m-auto p-6 text-muted-foreground">No readable tables or views in {data.schema}.</p>
			{:else if view === 'map'}
				<div class="min-h-0 flex-1" bind:clientWidth={width} bind:clientHeight={height}>
					<Canvas {tables} relations={data.relations} {viewport} selectedTableId={selected}
						onPan={(dx,dy) => { viewport.x += dx; viewport.y += dy; }} onZoom={zoom}
						onTableMove={(id, position) => positions[id] = position} onOpenTable={open} />
				</div>
			{:else if active}
				<div class="min-h-0 flex-1 flex-col" class:flex={view === 'rows'} class:hidden={view !== 'rows'}>
					{#key active.id}<Rows schema={data.schema} table={active} />{/key}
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

<style>
	th, td { padding: 0.75rem; }
</style>
