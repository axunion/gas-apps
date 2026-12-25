// Builds one app into apps/<name>/dist: its own files plus the lib/ files it imports.
// GAS has no ES modules, and all files share one global scope, so the import/export
// lines are removed and anything GAS could not run stops the build.
import { execFileSync } from "node:child_process";
import {
	cpSync,
	globSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { getAppDir, ROOT } from "./app.mjs";

const IMPORT_LINE = /^import \{ ?[\w$, ]*\} from ["']([^"']+)["'];$/;
const EXPORT_LINE = /^export \{ ?[\w$, ]*\};$/;
const TOP_LEVEL_NAME =
	/^(?:async )?(?:function\*?|const|let|var|class) ([\w$]+)/gm;

const appDir = getAppDir();
const srcDir = join(appDir, "src");
const distDir = join(appDir, "dist");
const buildDir = join(ROOT, ".build");
const builtSrcDir = join(buildDir, relative(ROOT, srcDir));
const builtLibDir = join(buildDir, "lib");

/** Returns where a compiled file goes in dist/. Only the app's src/ and lib/ are allowed. */
function getOutputPath(file) {
	if (file.startsWith(builtSrcDir + sep)) return relative(builtSrcDir, file);
	if (file.startsWith(builtLibDir + sep)) return relative(buildDir, file);
	throw new Error(`${file} is outside of the app's src/ and lib/.`);
}

rmSync(buildDir, { recursive: true, force: true });
rmSync(distDir, { recursive: true, force: true });
execFileSync(join(ROOT, "node_modules/.bin/tsc"), {
	cwd: ROOT,
	stdio: "inherit",
});

const outputs = new Map();
const processed = new Set();
const definedIn = new Map();
const queue = globSync("**/*.js", { cwd: builtSrcDir }).map((name) =>
	join(builtSrcDir, name),
);

for (const file of queue) {
	if (processed.has(file)) continue;
	processed.add(file);

	const output = getOutputPath(file);
	if (outputs.has(output)) {
		throw new Error(`${output} exists in both the app's src/ and lib/.`);
	}

	const lines = readFileSync(file, "utf8")
		.split("\n")
		.filter((line) => {
			if (/ as /.test(line)) return true;
			const specifier = line.match(IMPORT_LINE)?.[1];
			if (specifier?.startsWith("#lib/")) {
				queue.push(join(builtLibDir, `${specifier.slice("#lib/".length)}.js`));
				return false;
			}
			if (specifier?.startsWith(".")) {
				queue.push(resolve(dirname(file), `${specifier}.js`));
				return false;
			}
			return !EXPORT_LINE.test(line);
		});
	const code = lines.join("\n");

	const unsupported = code.match(/^(?:import|export)\b.*/m);
	if (unsupported) {
		throw new Error(`${output}: unsupported import/export: ${unsupported[0]}`);
	}

	for (const [, name] of code.matchAll(TOP_LEVEL_NAME)) {
		if (definedIn.has(name)) {
			throw new Error(
				`"${name}" is defined in both ${definedIn.get(name)} and ${output}.`,
			);
		}
		definedIn.set(name, output);
	}

	outputs.set(output, code);
}

// Copy the manifest and HTML files, then write the compiled code
cpSync(srcDir, distDir, {
	recursive: true,
	filter: (path) => !/\.ts$|\.DS_Store$/.test(path),
});
for (const [output, code] of outputs) {
	const path = join(distDir, output);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, code);
}

console.log(
	`${relative(ROOT, distDir)}: ${[...outputs.keys()].sort().join(", ")}`,
);
