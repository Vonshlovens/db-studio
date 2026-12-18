<script lang="ts">
	import { ArrowDown, ArrowRight, ChevronDown, Grid2X2, LayoutDashboard, Undo2 } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import type { Arrangement } from '$lib/editor/auto-layout';

	let { arrangement, gap, onArrange, onUndo }: {
		arrangement: Arrangement;
		gap: number;
		onArrange: (arrangement: Arrangement, gap: number) => void;
		onUndo?: () => void;
	} = $props();

	const layouts = [
		{ value: 'LR', label: 'Left to right', icon: ArrowRight },
		{ value: 'TB', label: 'Top to bottom', icon: ArrowDown },
		{ value: 'grid', label: 'Alphabetical grid', icon: Grid2X2 }
	] as const;
	const spacings = [
		{ value: 48, label: 'Compact' },
		{ value: 80, label: 'Standard' },
		{ value: 120, label: 'Spacious' }
	];
</script>

<div class="flex items-center rounded-lg border p-0.5">
	<Button variant="ghost" size="sm" onclick={() => onArrange(arrangement, gap)}>
		<LayoutDashboard /> Auto arrange
	</Button>
	<span class="h-5 border-l"></span>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon-sm" aria-label="Auto arrange options" title="Auto arrange options">
					<ChevronDown />
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-52">
			<DropdownMenu.Label>Layout</DropdownMenu.Label>
			<DropdownMenu.RadioGroup value={arrangement} aria-label="Layout">
				{#each layouts as layout}
					<DropdownMenu.RadioItem value={layout.value} onSelect={() => onArrange(layout.value, gap)}>
						<layout.icon /> {layout.label}
					</DropdownMenu.RadioItem>
				{/each}
			</DropdownMenu.RadioGroup>
			<DropdownMenu.Separator />
			<DropdownMenu.Label>Spacing</DropdownMenu.Label>
			<DropdownMenu.RadioGroup value={String(gap)} aria-label="Spacing">
				{#each spacings as spacing}
					<DropdownMenu.RadioItem value={String(spacing.value)} onSelect={() => onArrange(arrangement, spacing.value)}>
						{spacing.label}
					</DropdownMenu.RadioItem>
				{/each}
			</DropdownMenu.RadioGroup>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
	<span class="h-5 border-l"></span>
	<Button variant="ghost" size="icon-sm" aria-label="Undo auto arrange" title="Undo auto arrange" disabled={!onUndo} onclick={onUndo}>
		<Undo2 />
	</Button>
</div>
