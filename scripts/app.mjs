import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

export const ROOT = resolve(import.meta.dirname, "..");

/** Reads the app name from the command line and returns its directory. */
export function getAppDir() {
	const name = process.argv[2] ?? "";
	const dir = join(ROOT, "apps", name);

	if (!/^[a-z0-9-]+$/.test(name) || !existsSync(join(dir, "src"))) {
		throw new Error(`Specify an app in apps/: "${name}" was not found.`);
	}

	return dir;
}
