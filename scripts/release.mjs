// Checks, tests, builds, and pushes one app, then updates its existing deployment.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getAppDir, ROOT } from "./app.mjs";

const appDir = getAppDir();
const idFile = join(appDir, ".deployment-id");
const deploymentId = existsSync(idFile)
	? readFileSync(idFile, "utf8").trim()
	: "";

if (!existsSync(join(appDir, ".clasp.json")) || !deploymentId) {
	throw new Error(`${appDir} needs .clasp.json and .deployment-id.`);
}

// Without "webapp", updating the deployment would take the web app URL down
const manifest = JSON.parse(
	readFileSync(join(appDir, "src/appsscript.json"), "utf8"),
);
if (!manifest.webapp) {
	throw new Error(`${appDir}/src/appsscript.json has no "webapp" settings.`);
}

const run = (command, args, cwd = ROOT) =>
	execFileSync(command, args, { cwd, stdio: "inherit" });
const clasp = join(ROOT, "node_modules/.bin/clasp");

run("pnpm", ["check"]);
run("pnpm", ["test", "--run"]);
run("node", ["scripts/build.mjs", process.argv[2]]);
run(clasp, ["push", "--force"], appDir);
run(clasp, ["redeploy", deploymentId], appDir);
