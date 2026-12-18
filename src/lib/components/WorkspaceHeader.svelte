<script lang="ts">
	import { Database, Settings } from '@lucide/svelte';
	import { page } from '$app/state';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import { Button } from '$lib/components/ui/button';

	let { browse, entra }: { browse: boolean; entra: boolean } = $props();
</script>

<header class="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
	<div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
		<a class="flex items-center gap-2.5 font-semibold tracking-tight" href="/" aria-label="DB Studio home">
			<span class="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
				<Database class="size-5" />
			</span>
			<span class:hidden={browse && entra} class="sm:inline">DB Studio</span>
		</a>
		<div class="flex items-center gap-1 sm:gap-2">
			{#if browse}
				<Button href="/browse" variant="outline" aria-label="Browse data" title="Browse data">
					<Database /><span class="hidden sm:inline">Browse data</span>
				</Button>
			{/if}
			{#if entra}<form method="POST" action="/auth/logout"><Button type="submit" variant="ghost">Sign out</Button></form>{/if}
			{#if page.route.id !== '/settings'}
				<Button href="/settings" variant="ghost" aria-label="Settings" title="Settings">
					<Settings /><span class="hidden sm:inline">Settings</span>
				</Button>
			{/if}
			<ThemeToggle />
		</div>
	</div>
</header>
