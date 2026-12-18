import { defineConfig } from "@playwright/test";

// E2E runs against the production build served by vite preview - the same
// single-file artifact users download. IndexedDB state is per browser
// context, so each test starts with a fresh device.
export default defineConfig({
	testDir: "e2e",
	timeout: 60_000,
	use: { baseURL: "http://localhost:4173" },
	webServer: {
		command: "npm run build && npm run preview -- --port 4173",
		url: "http://localhost:4173",
		reuseExistingServer: false,
		timeout: 120_000,
	},
});
