<script lang="ts">
	import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, ChevronLeft, ChevronRight, RefreshCw } from '@lucide/svelte';
	import { filterLimit, foreignKeys, relatedFilters, type Filter, type ForeignKeyPart, type RowQuery } from '$lib/browse';
	import type { Table } from '$lib/types';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';

	let { schema, table, tables, relations, query, onChange, onOpen }: {
		schema: string;
		table: Table;
		tables: Table[];
		relations: ForeignKeyPart[];
		query: RowQuery;
		onChange: (query: RowQuery) => void;
		onOpen: (id: string, filters: Filter[]) => void;
	} = $props();
	const keys = $derived(foreignKeys(table, tables, relations));
	const { filters, sort, descending, page } = $derived(query);
	let column = $derived(filters[0]?.column ?? table.columns[0]?.name);
	let operator = $derived<Filter['operator']>(filters[0]?.operator ?? 'contains');
	let text = $derived(filters[0]?.value ?? '');
	const needsValue = $derived(operator === 'contains' || operator === 'equals');
	let refresh = $state(0);
	let result = $state.raw<{ names: string[]; rows: (string | null)[][]; more: boolean }>();
	let failure = $state('');

	$effect(() => {
		void refresh;
		const controller = new AbortController();
		const body = JSON.stringify({ schema, table: table.name, ...query });
		result = undefined;
		failure = '';
		fetch('/api/browse', { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: controller.signal })
			.then(async response => {
				if (controller.signal.aborted) return;
				if (response.status === 401) { failure = 'Session expired. Reload to sign in.'; return; }
				if (!response.ok) throw new Error();
				const value = await response.json();
				if (controller.signal.aborted) return;
				if (value.names.length !== table.columns.length || table.columns.some((c, i) => c.name !== value.names[i])) {
					failure = 'The schema changed. Reload to see the current columns.';
					return;
				}
				result = value;
			})
			.catch(() => { if (!controller.signal.aborted) failure = 'Could not load rows. Try another sort or refresh.'; });
		return () => controller.abort();
	});
</script>

<form class="flex flex-wrap items-center gap-2 border-b px-4 py-3" onsubmit={e => {
	e.preventDefault();
	onChange({ ...query, page: 0, filters: [{ column, operator, value: needsValue ? text : '' }] });
}}>
	{#if filters.length > 1}
		{#each filters as filter}
			<span class="truncate rounded-md bg-muted px-2.5 py-1.5 font-mono text-xs">{filter.column} = {filter.value || "''"}</span>
		{/each}
	{:else}
		<select aria-label="Filter column" class="h-9 max-w-44 rounded-md border bg-background px-2" bind:value={column}>
			{#each table.columns as col}<option value={col.name}>{col.name}</option>{/each}
		</select>
		<select aria-label="Filter operator" class="h-9 rounded-md border bg-background px-2" bind:value={operator}>
			<option value="contains">Contains</option>
			<option value="equals">Equals</option>
			<option value="empty">Is empty</option>
			<option value="null">Is NULL</option>
		</select>
		{#if needsValue}
			<Input class="min-w-28 flex-1 sm:max-w-xs" aria-label="Filter value" placeholder={operator === 'equals' ? 'Exact value…' : 'Search text…'} maxlength={filterLimit} required bind:value={text} />
		{/if}
		<Button class="bg-indigo-600 text-white hover:bg-indigo-700" type="submit" disabled={needsValue && !text}>Filter</Button>
	{/if}
	{#if filters.length}<Button variant="ghost" onclick={() => onChange({ ...query, page: 0, filters: [] })}>Clear</Button>{/if}
	<Button variant="outline" class="ml-auto" size="icon" aria-label="Refresh rows" onclick={() => refresh++}><RefreshCw /></Button>
</form>
<div class="min-h-0 flex-1 overflow-auto">
	<table class="w-full text-left">
		<thead class="sticky top-0 bg-muted">
			<tr>{#each table.columns as col}
				<th class="border-r border-b px-2 py-1" aria-sort={sort !== col.name ? 'none' : descending ? 'descending' : 'ascending'}>
					<Button size="sm" variant="ghost" onclick={() => onChange({ ...query, descending: sort === col.name && !descending, sort: col.name, page: 0 })}>
						{col.name}
						{#if sort !== col.name}<ArrowUpDown class="size-3 text-muted-foreground" />{:else if descending}<ArrowDown />{:else}<ArrowUp />{/if}
					</Button>
				</th>
			{/each}</tr>
		</thead>
		<tbody>
			{#each result?.rows ?? [] as row}
				<tr class="even:bg-muted/25 hover:bg-indigo-500/5">
					{#each row as value, i}
						{@const links = keys[i].flatMap(key => {
							const lookup = relatedFilters(key.parts, row);
							return lookup ? [{ target: key.target, lookup }] : [];
						})}
						<td class="max-w-md border-r border-b px-4 py-2.5 whitespace-pre-wrap break-words tabular-nums">
							{#if links.length}
								{#each links as { target, lookup }}
									<button type="button" class="inline-flex max-w-full cursor-pointer items-center gap-1 rounded-sm text-indigo-700 underline-offset-4 hover:underline focus-visible:ring-2 dark:text-indigo-300"
										title={`Open related row in ${target.name}`} aria-label={`Open ${target.name} for ${value || 'empty string'}`}
										onclick={() => onOpen(target.id, lookup)}>
										<span class="min-w-0 text-left">{value || "''"}{links.length > 1 ? ` (${target.name})` : ''}</span><ArrowUpRight class="size-3.5 shrink-0" />
									</button>
								{/each}
							{:else if value === null}<i class="text-muted-foreground">NULL</i>{:else if Array.from(value).length > 1024}{Array.from(value).slice(0,1024).join('')}…{:else}{value}{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
	{#if !result?.rows.length}<p role="status" class="p-10 text-center text-muted-foreground">{failure || (!result ? 'Loading rows…' : filters.length ? 'No matching rows.' : 'No rows on this page.')}</p>{/if}
</div>
<footer class="flex items-center gap-2 border-t px-4 py-3 text-xs">
	<span class="mr-auto text-muted-foreground">{result?.rows.length ?? 0} {result?.rows.length === 1 ? 'row' : 'rows'} · Page {page + 1}</span>
	<Button variant="outline" size="sm" disabled={!page} onclick={() => onChange({ ...query, page: page - 1 })}><ChevronLeft /> Previous</Button>
	<Button variant="outline" size="sm" disabled={!result?.more} onclick={() => onChange({ ...query, page: page + 1 })}>Next <ChevronRight /></Button>
</footer>
