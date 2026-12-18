<script lang="ts">
	import { Database, LockKeyhole, PanelsTopLeft } from '@lucide/svelte';
	import WorkspaceHeader from '$lib/components/WorkspaceHeader.svelte';
	import * as Card from '$lib/components/ui/card';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Settings · DB Studio</title></svelte:head>

{#snippet setting(label: string, value: string | number)}
	<div class="grid grid-cols-[minmax(8rem,35%)_1fr] items-baseline gap-3 py-3">
		<dt class="text-muted-foreground">{label}</dt>
		<dd class="font-medium wrap-anywhere">{value}</dd>
	</div>
{/snippet}

<div class="min-h-screen bg-muted/30">
	<WorkspaceHeader browse={data.browse} entra={data.entra} />
	<main class="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
		<div class="flex items-center gap-4">
			<h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">Settings</h1>
			<span class="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
				<LockKeyhole size={13} />Read only
			</span>
		</div>
		<p class="mt-3 mb-7 text-muted-foreground">To change these settings, update the server configuration.</p>

		<Card.Root class="gap-2 pb-2 sm:pb-3">
			<Card.Header>
				<h2 class="flex items-center gap-2 text-base font-semibold"><Database size={18} />PostgreSQL browser</h2>
			</Card.Header>
			<Card.Content>
				{#if data.postgres}
					<dl class="divide-y">
						{@render setting('Database', data.postgres.database)}
						{@render setting('Host', data.postgres.host)}
						{@render setting('Port', data.postgres.port)}
						{@render setting('Authentication', data.postgres.authentication)}
					</dl>
				{:else}
					<p class="pb-3 text-muted-foreground">No PostgreSQL database is configured for browsing.</p>
				{/if}
			</Card.Content>
		</Card.Root>

		<Card.Root class="mt-5 gap-2 pb-2 sm:pb-3">
			<Card.Header>
				<h2 class="flex items-center gap-2 text-base font-semibold"><PanelsTopLeft size={18} />Workspace</h2>
			</Card.Header>
			<Card.Content>
				<dl class="divide-y">
					{@render setting('Sign-in', data.signIn)}
					{@render setting('Diagram storage', data.storage)}
				</dl>
			</Card.Content>
		</Card.Root>
	</main>
</div>
