import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-bun';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({ adapter: adapter(), alias: { '$lib': 'src/lib' } })
	],
	test: {
		environment: 'node',
		include: ['src/**/*.test.ts']
	}
});
