# GAS Post to Sheet

Google Apps Script (GAS) web endpoint that appends form submissions to Google Sheets, with
reCAPTCHA v3 verification.

## How It Works

1. A GET request tells whether the form has expired.
2. A POST request looks up the form by `type` in a config spreadsheet, validates the
   fields, and verifies the reCAPTCHA token.
3. It appends one row to the target sheet: the submission date, then the fields in the
   configured order.

## API

### Check status

```
GET https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec?type={TYPE}
```

```json
{ "result": "done", "expired": false }
```

### Submit a form

```
POST https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec
```

```json
{
  "type": "contact",
  "recaptchaToken": "...",
  "name": "Alice",
  "message": "Hello"
}
```

- Get the token with `grecaptcha.execute(siteKey, { action: "submit" })`. Any other action
  is rejected
- A field is a string or an array of strings, which are joined with `,`
- Fields that are not configured are ignored

```json
{ "result": "done" }
```

### Error

```json
{ "result": "error", "error": "Request failed." }
```

## Configuration

In the config spreadsheet, create a sheet named `list`:

| expired | type | fileId | sheetName |
|---------|------|--------|-----------|
| (blank or ☑) | contact | target_spreadsheet_id | SheetTabName |

- The form is open while `expired` is empty or an unchecked checkbox. Any other value
  closes it, and submissions are rejected
- `type` must be unique

Then create a sheet named after each `type`, with one row per field:

| Name | Maxlength | Required |
|------|-----------|----------|
| name | 50 | TRUE |
| message | 1000 | FALSE |

- `Maxlength` is needed for every field. If it is blank or 0, any non-empty value is rejected
- An optional field left out of a submission is written as an empty cell

Script Properties to set (Apps Script editor: Project Settings > Script properties):

| Name | Value |
|------|-------|
| `SPREADSHEET_ID_CONFIG` | The config spreadsheet ID |
| `RECAPTCHA_SECRET` | The reCAPTCHA v3 secret key |

## Build & Deploy

See the [root README](../../README.md#commands). The app name is `post-to-sheet`.

## Error Cases (Examples)

The response never tells the cause; it is only logged. To see it, set the same parameters in
`_doGet` or `_doPost` and run that function in the Apps Script editor. A reCAPTCHA token works
only once and expires, so `_doPost` needs a fresh one to get past the verification:

| Situation | Logged message |
|-----------|---------------|
| Missing `type` or `recaptchaToken` | `Invalid parameter.` |
| Missing script property | `Invalid script properties.` |
| No sheet named `list` | `Config sheet not found.` |
| Unknown `type` | `Config not found: type='...'` |
| No sheet named after the `type` | `Field sheet not found: type='...'` |
| No fields in that sheet | `No fields configured: type='...'` |
| Form closed | `The form has expired.` |
| Invalid field | `"name" is required.`, `"name" is too long. ...` |
| Token invalid, expired, or already used | `reCAPTCHA verification failed (...)` |
| Low reCAPTCHA score | `reCAPTCHA score ... is below threshold 0.5` |
| Token issued for another action | `reCAPTCHA action "..." does not match expected "submit"` |
| Target sheet missing | `Sheet not found.` |
