import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { configDefaults, defineConfig } from "vitest/config";

// The release artifact is one self-contained .html file: JS and CSS inlined,
// no external requests possible. The same build is hosted as the static demo.
export default defineConfig({
	plugins: [tailwindcss(), viteSingleFile()],
	build: {
		target: "es2022",
		assetsInlineLimit: 100000000,
		cssCodeSplit: false,
	},
	test: {
		exclude: [...configDefaults.exclude, "e2e/**"],
		environment: "node",
	},
});
