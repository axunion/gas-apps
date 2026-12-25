# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Premise

- One repository holds every GAS app (`apps/`) and the functions they share (`lib/`). It has a single `package.json`; don't introduce workspaces or a bundler. See `README.md` for the build, release, and safety rules
- Each app is deployed self-contained: the build copies the `lib/` files it imports into its `dist/`. Don't propose loading them as a GAS library at runtime (considered and rejected: too heavy and awkward)
- Never run `clasp push`, `clasp deploy`, or `pnpm release` unless asked: they change live apps
- Safety comes first: judge every function by how it behaves in every app, including public web apps with untrusted input. Prefer safe defaults and fail closed

## Architecture

- Function names in `lib/` end with `_` so that `google.script.run` cannot call them; file names have no underscore. Keep helpers nested inside the function, because every top-level name becomes global in the app
- Functions use parameter object pattern (destructured object params, not positional args)
- Functions depend on GAS globals (`DriveApp`, `SpreadsheetApp`, `UrlFetchApp`, `Utilities`) available at runtime; logging uses `console` (V8 runtime standard)
- `type SheetCell = number | string | boolean | Date | null | undefined` is defined locally in multiple files (not centralized)
- Keep error handling simple (GAS scripts, not servers): validate inputs up front (non-empty strings etc.), then let GAS API errors propagate as-is — never wrap errors in try/catch just to relabel the message. Use catch only when processing must continue (e.g. skipping a bad file in a loop); stringify the `unknown` error with `String(e)` there
- Don't add runtime `typeof` checks for values the TypeScript signature already guarantees; the exception is functions that validate untrusted runtime input by design (e.g. `validateParameters`, API response shapes in `verifyRecaptcha`)

## Documentation

- See `README.md` for dev commands, function list, and usage; `test/README.md` for mock architecture and test conventions
- When adding new `lib/` files, update the function table in `README.md` (and the app table for a new app); add a `docs/<name>.setup.md` guide if the function requires external service configuration

## Tooling

- Linter/formatter: Biome (not ESLint/Prettier)
