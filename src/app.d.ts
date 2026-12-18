// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			ownerId: string;
			browse: boolean;
			entra: boolean;
		}
		// interface PageData {}
		interface PageState {
			browseVisit?: string;
		}
		// interface Platform {}
	}
}

export {};
