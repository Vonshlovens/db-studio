<script lang="ts">
	import { Check, Search, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import type { Table, TableGroup } from '$lib/types';
	import { palette, saveGroup } from './groups';

	let { tables, groups, membership, onchange }: {
		tables: Table[];
		groups: TableGroup[];
		membership: Map<string, TableGroup>;
		onchange: (groups: TableGroup[]) => void;
	} = $props();

	let open = $state(false);
	let editing = $state.raw<TableGroup>();
	let groupId = $state('');
	let removing = $state(false);
	let name = $state('');
	let color = $state('');
	let search = $state('');
	let members = $state.raw<string[]>([]);
	const duplicate = $derived(groups.some(g => g.id !== groupId && g.name.toLowerCase() === name.trim().toLowerCase()));
	const valid = $derived(name.trim() && !duplicate && members.length > 0);
	const choices = $derived(editing ? tables.slice().sort((a, b) =>
		Number(membership.get(b.id)?.id === groupId) - Number(membership.get(a.id)?.id === groupId)) : tables);
	const matches = $derived(choices.filter(t => t.name.toLowerCase().includes(search.toLowerCase())));
	const moved = $derived(members.filter(id => membership.has(id) && membership.get(id)?.id !== groupId));

	export function show(group?: TableGroup) {
		editing = group;
		groupId = group?.id ?? crypto.randomUUID();
		removing = false;
		name = group?.name ?? '';
		const colors = Object.values(palette);
		color = group?.color ?? colors.find(c => !groups.some(g => g.color === c)) ?? colors[groups.length % colors.length];
		members = group?.tableIds.slice() ?? [];
		search = '';
		open = true;
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!valid) return;
		onchange(saveGroup(groups, { id: groupId, name: name.trim(), color, tableIds: members }));
		open = false;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100dvh-2rem)] overflow-y-auto">
		{#if removing && editing}
			<Dialog.Header>
				<Dialog.Title class="pr-6 break-words">Dissolve “{editing.name}”?</Dialog.Title>
				<Dialog.Description>Its tables will stay on the map as ungrouped tables.</Dialog.Description>
			</Dialog.Header>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => removing = false}>Cancel</Button>
				<Button variant="destructive" onclick={() => { onchange(groups.filter(g => g.id !== groupId)); open = false; }}>Dissolve group</Button>
			</Dialog.Footer>
		{:else}
			<form class="grid min-w-0 gap-5" onsubmit={submit}>
				<Dialog.Header>
					<Dialog.Title>{editing ? 'Edit group' : 'New group'}</Dialog.Title>
					<Dialog.Description>Groups are saved in this browser for this schema.</Dialog.Description>
				</Dialog.Header>
				<div class="grid gap-2">
					<label class="font-medium" for="group-name">Group name</label>
					<Input id="group-name" maxlength={60} placeholder="e.g. Billing" bind:value={name} aria-invalid={duplicate} />
					{#if duplicate}<p class="text-xs text-destructive" role="alert">A group with that name already exists.</p>{/if}
				</div>
				<fieldset class="flex flex-wrap gap-3">
					<legend class="mb-2 font-medium">Color</legend>
					{#each Object.entries(palette) as [label, swatch]}
						<label class="relative grid size-7 cursor-pointer place-items-center rounded-full text-white" style:background={swatch} title={label}>
							<input type="radio" name="color" aria-label={label} value={swatch} bind:group={color}
								class="absolute inset-0 cursor-pointer appearance-none rounded-full ring-offset-2 ring-offset-popover checked:ring-2 focus-visible:outline-2 focus-visible:outline-offset-4" style:--tw-ring-color={swatch} />
							{#if color === swatch}<Check class="size-4" strokeWidth={3} />{/if}
						</label>
					{/each}
				</fieldset>
				<div class="grid min-w-0 gap-2">
					<div class="flex justify-between font-medium">Tables and views <span class="text-xs font-normal text-muted-foreground" aria-live="polite">{members.length} selected</span></div>
					<div class="overflow-hidden rounded-lg border">
						<div class="relative border-b"><Search class="absolute top-2.5 left-3 size-4 text-muted-foreground" />
							<Input class="rounded-none border-0 pl-9 shadow-none focus-visible:ring-inset" aria-label="Search tables and views" placeholder="Search tables and views" bind:value={search} />
						</div>
						<div class="h-56 max-h-[32dvh] overflow-y-auto p-1">
							{#each matches as table (table.id)}
								{@const owner = membership.get(table.id)}
								<label class="flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 hover:bg-muted">
									<input type="checkbox" aria-label={table.name} class="size-4 shrink-0 accent-indigo-600 dark:scheme-dark" checked={members.includes(table.id)}
										onchange={e => members = e.currentTarget.checked ? [...members, table.id] : members.filter(id => id !== table.id)} />
									<span class="truncate" title={table.name}>{table.name}</span>
									{#if owner && owner.id !== groupId}
										<span class="ml-auto size-2 shrink-0 rounded-full" style:background={owner.color}></span>
										<span class="max-w-1/2 truncate text-xs text-muted-foreground" title={owner.name}>{owner.name}</span>
									{/if}
								</label>
							{:else}<p class="p-3 text-muted-foreground">No tables found</p>{/each}
						</div>
					</div>
					{#if moved.length}<p role="status" class="text-xs text-muted-foreground">{moved.length} {moved.length === 1 ? 'table will leave its current group' : 'tables will leave their current groups'}. Empty groups will disappear.</p>{/if}
				</div>
				<Dialog.Footer class="flex-row justify-end">
					{#if editing}<Button class="mr-auto text-destructive" size="icon" variant="ghost" aria-label="Dissolve group" title="Dissolve group" onclick={() => removing = true}><Trash2 /></Button>{/if}
					<Button variant="outline" onclick={() => open = false}>Cancel</Button>
					<Button type="submit" class="bg-indigo-600 text-white hover:bg-indigo-700" disabled={!valid}>{editing ? 'Save changes' : 'Create group'}</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
