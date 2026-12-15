<script lang="ts">
	import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, RefreshCw } from '@lucide/svelte';
	import type { Table } from '$lib/types';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';

	let { schema, table }: { schema: string; table: Table } = $props();
	let column = $derived(table.columns[0]?.name ?? '');
	let text = $state('');
	let filter = $state('');
	let sort = $state('');
	let descending = $state(false);
	let page = $state(0);
	let refresh = $state(0);
	let result = $state.raw<{ names: string[]; rows: (string | null)[][]; more: boolean }>();
	let failure = $state('');

	$effect(() => {
		void refresh;
		const controller = new AbortController();
		const body = JSON.stringify({ schema, table: table.name, column, filter, sort, descending, page });
		result = undefined;
		failure = '';
		fetch('/api/browse', { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: controller.signal })
			.then(async response => {
				if (response.status === 401) { failure = 'Session expired. Reload to sign in.'; return; }
				if (!response.ok) throw new Error();
				const value = await response.json();
				if (value.names.length !== table.columns.length || table.columns.some((c, i) => c.name !== value.names[i])) {
					failure = 'The schema changed. Reload to see the current columns.';
					return;
				}
				if (!controller.signal.aborted) result = value;
			})
			.catch(() => { if (!controller.signal.aborted) failure = 'Could not load rows. Try another sort or refresh.'; });
		return () => controller.abort();
	});
</script>

<form class="flex flex-wrap items-center gap-2 border-b px-4 py-3" onsubmit={e => { e.preventDefault(); page = 0; filter = text; }}>
	<select aria-label="Filter column" class="h-9 max-w-44 rounded-md border bg-background px-2" bind:value={column} onchange={() => { page = 0; filter = ''; text = ''; }}>
		{#each table.columns as col}<option value={col.name}>{col.name}</option>{/each}
	</select>
	<Input class="min-w-28 flex-1 sm:max-w-xs" aria-label="Contains" placeholder="Contains…" maxlength={200} bind:value={text} />
	<Button class="bg-indigo-600 text-white hover:bg-indigo-700" type="submit">Filter</Button>
	{#if filter}<Button variant="ghost" onclick={() => { page = 0; filter = ''; text = ''; }}>Clear</Button>{/if}
	<Button variant="outline" class="ml-auto" size="icon" aria-label="Refresh rows" onclick={() => refresh++}><RefreshCw /></Button>
</form>
<div class="min-h-0 flex-1 overflow-auto">
	<table class="w-full text-left">
		<thead class="sticky top-0 bg-muted">
			<tr>{#each table.columns as col}
				<th class="border-r border-b px-2 py-1" aria-sort={sort !== col.name ? 'none' : descending ? 'descending' : 'ascending'}>
					<Button size="sm" variant="ghost" onclick={() => { descending = sort === col.name && !descending; sort = col.name; page = 0; }}>
						{col.name}
						{#if sort !== col.name}<ArrowUpDown class="size-3 text-muted-foreground" />{:else if descending}<ArrowDown />{:else}<ArrowUp />{/if}
					</Button>
				</th>
			{/each}</tr>
		</thead>
		<tbody>
			{#each result?.rows ?? [] as row}
				<tr class="even:bg-muted/25 hover:bg-indigo-500/5">
					{#each row as value}
						<td class="max-w-md border-r border-b px-4 py-2.5 whitespace-pre-wrap break-words tabular-nums">
							{#if value === null}<i class="text-muted-foreground">NULL</i>{:else if Array.from(value).length > 1024}{Array.from(value).slice(0,1024).join('')}…{:else}{value}{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
	{#if !result?.rows.length}<p role="status" class="p-10 text-center text-muted-foreground">{failure || (!result ? 'Loading rows…' : filter ? 'No matching rows.' : 'No rows on this page.')}</p>{/if}
</div>
<footer class="flex items-center gap-2 border-t px-4 py-3 text-xs">
	<span class="mr-auto text-muted-foreground">{result?.rows.length ?? 0} {result?.rows.length === 1 ? 'row' : 'rows'} · Page {page + 1}</span>
	<Button variant="outline" size="sm" disabled={!page} onclick={() => page--}><ChevronLeft /> Previous</Button>
	<Button variant="outline" size="sm" disabled={!result?.more} onclick={() => page++}>Next <ChevronRight /></Button>
</footer>
