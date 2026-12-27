# Project facts

- Test: `pnpm test --run`
- Typecheck and lint: `pnpm check` (neither covers `test/`)
- Build: `pnpm build <app>` for each app a change reaches, including through `lib/`
- Enforced by: no git hook or CI; only `pnpm release` runs the checks and tests
- Tests live in `test/<name>.test.ts` for `lib/` and `test/apps/<app>/<file>.test.ts` for
  apps; `template/` and `scripts/` have none.
- Risk areas:
  - `apps/*/src/` and `template/src/`: `doGet`/`doPost` take anonymous input and can run
    with the owner's permissions; `appsscript.json` sets scopes and access
  - `lib/validateParameters.ts`, `lib/verifyRecaptcha.ts`, `lib/detectImageMimeType.ts`,
    `lib/formatEmailTemplate.ts`, `lib/sendToSlack.ts`: validate or escape untrusted input
  - `lib/consolidateData.ts`: overwrites and clears sheet data
  - `scripts/build.mjs`, `scripts/release.mjs`: a bug ships broken code to a live app
- Conventions: `CLAUDE.md`, `.claude/rules/commits.md`, `.claude/rules/conventions.md`,
  `.claude/rules/testing.md`, `test/README.md`, `README.md` ("Using shared functions" and
  "Safety"), `biome.json`
- External APIs to look up rather than recall: GAS services, clasp, Slack
  `chat.postMessage`, LINE Messaging API, reCAPTCHA v3 `siteverify` (clasp and the GAS
  types are pinned in `package.json` and `pnpm-lock.yaml`; the HTTP APIs have no pin)
- Running the app: apps run only on GAS, so `pnpm build <app>` is the last local check.
