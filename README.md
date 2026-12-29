# GAS Apps

Google Apps Script (GAS) apps written in TypeScript, and the functions they share.

```
apps/<name>/          # One GAS project each
  src/                # Source code and appsscript.json
  dist/               # Build output (clasp push target, not tracked)
  .clasp.json         # Script ID (not tracked)
  .deployment-id      # Deployment ID (not tracked)
lib/                  # Shared functions
template/             # Starting point for a new app
test/                 # Tests for lib/ and apps/
docs/                 # Setup guides for external services
```

## Apps

| App | Description |
|-----|-------------|
| [`fetch-from-sheet`](apps/fetch-from-sheet/README.md) | Return filtered rows of a sheet as JSON |
| [`post-to-sheet`](apps/post-to-sheet/README.md) | Append form submissions to a sheet, with reCAPTCHA verification |
| [`simple-uploader`](apps/simple-uploader/README.md) | Receive files into a Drive folder through links that expire |

## Commands

Requires Node.js 22 or later and pnpm.

```bash
pnpm install               # Setup
pnpm check                 # Lint, format, and type check everything
pnpm fix                   # Auto-fix lint and format issues
pnpm test                  # Run tests (--watch for watch mode)
pnpm build <app>           # Build one app into apps/<app>/dist
pnpm release <app>         # Check, test, build, push, and update the existing deployment
```

Run these in the repository root, and `clasp` in the app's directory
(`cd apps/<app> && pnpm exec clasp push`). Log in once per machine with
`pnpm exec clasp login`.

## Using shared functions

```ts
import { sendToSlack_ } from "#lib/sendToSlack";
```

GAS does not support ES modules. `pnpm build` copies only the `lib/` files that the app
imports into its `dist/`, and removes the `import` and `export` lines. Each deployed app is
self-contained: a change in `lib/` reaches it only when that app is released.

- Files in an app also need to `import` from each other (`"./file"`).
- Export the functions that GAS or the editor calls, such as `doGet`. Otherwise Biome
  reports them as unused.
- Only `import { name } from "..."` and `export { name }` are supported. The build stops on
  any other form, such as `as` aliases, `export function`, or npm packages.
- All files share one global scope in GAS. The build stops if two files define the same
  top-level name.

## Functions

| Function | Description |
|----------|-------------|
| `consolidateData_` | Consolidate sheets from a Drive folder into one sheet, neutralizing formulas |
| `detectImageMimeType_` | Detect JPEG/PNG/GIF/WebP from base64 data (SVG is rejected) |
| `duplicateFile_` | Duplicate a Drive file into a folder |
| `filter_` | Filter sheet rows by a column value |
| `formatEmailTemplate_` | Replace `{{placeholder}}`s in a template, escaping values for HTML |
| `getIndexes_` | Get column indexes from a header row |
| `getUniqueValues_` | Get unique values from a column |
| `groupBy_` | Group sheet rows by a column value |
| `listFiles_` | List files in a Drive folder, sorted by name or date |
| `saveImage_` | Save an image blob to Drive |
| `sendToLine_` | Send a LINE push message ([setup guide](docs/sendToLine.setup.md)) |
| `sendToSlack_` | Send a Slack message ([setup guide](docs/sendToSlack.setup.md)) |
| `validateParameters_` | Validate untrusted input parameters (e.g. `doPost` payloads) |
| `verifyRecaptcha_` | Verify a reCAPTCHA v3 token, its action, and its score |

## Adding an app

```bash
cp -R template apps/<app>
cd apps/<app>
```

Then connect it to a GAS project in one of two ways:

```bash
# A. Create a new project (generates .clasp.json)
pnpm exec clasp create --type webapp --title "Project Name" --rootDir dist

# B. Use an existing project
echo '{ "scriptId": "<SCRIPT_ID>", "rootDir": "dist" }' > .clasp.json
```

`clasp push` replaces the code and manifest of the connected project with `dist/`.

### First deployment

This makes the web app public, so go through [Safety](#safety) first. Run `pnpm build <app>`
in the repository root, then in the app's directory:

```bash
pnpm exec clasp push
pnpm exec clasp deploy
echo "<DEPLOYMENT_ID>" > .deployment-id   # printed by clasp deploy
```

Finally, run a function in the Apps Script editor to authorize the script.

If the project already has a public web app, skip `clasp deploy` and use its ID: the part
of the URL between `/s/` and `/exec`. After that, `pnpm release <app>` keeps the same URL.

## Safety

- **Keep the trailing underscore.** In a web app that serves HTML, visitors can call any
  global function through `google.script.run` with any arguments, except functions whose
  names end with `_`. Call these functions from your own entry points, and validate input there.
- **Never pass file or folder IDs from user input.** A web app that executes as you can
  reach everything you can access in Drive.
- **Keep tokens and secrets in Script Properties** (`PropertiesService`), not in code.
- **Writing untrusted text to a sheet**: `setValues` and `appendRow` can evaluate strings as
  formulas. Prefix a string with `'` if it starts with `=`, `+`, `-`, or `@`, including after
  leading whitespace (`/^\s*[=+\-@]/`). `validateParameters_` does not do this.
- **Do not return raw error messages to web app visitors.** They can contain API responses.

### Scopes and publishing

The template's `appsscript.json` only allows external requests (`UrlFetchApp`). Add the
scopes each app needs to `oauthScopes`. If the web app is already deployed, build and
`clasp push`, then run a function in the editor to re-authorize before `pnpm release`:

| Service | Scope |
|---------|-------|
| `SpreadsheetApp` | `https://www.googleapis.com/auth/spreadsheets` |
| `DriveApp` | `https://www.googleapis.com/auth/drive` |
| `MailApp` | `https://www.googleapis.com/auth/script.send_mail` |

With the template's `webapp` settings, anyone can call the web app, and it runs with your
permissions.

Before publishing a form, in addition to the rules above:

- [ ] Verify the reCAPTCHA token in `doPost`
- [ ] Accept only expected fields, and check their type and length
- [ ] Reject submissions in `doPost` after the form closes
- [ ] Write an empty value for missing optional fields so columns stay aligned
- [ ] Never return submitted data from `doGet`
- [ ] Share the response and config sheets with specific people only, not by link

After the event, disable the deployment and delete the responses once they are no
longer needed.

## History

This repository replaces [gas-functions](https://github.com/axunion/gas-functions),
[gas-template](https://github.com/axunion/gas-template),
[gas-fetch-from-sheet](https://github.com/axunion/gas-fetch-from-sheet),
[gas-post-to-sheet](https://github.com/axunion/gas-post-to-sheet), and
[gas-simple-uploader](https://github.com/axunion/gas-simple-uploader). Their history stays there.
