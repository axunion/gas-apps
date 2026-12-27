# GAS Fetch From Sheet

Simple Google Apps Script (GAS) web endpoint that reads Google Sheets using a config sheet.

## How It Works

1. A GET request calls `doGet`.
2. The script reads a config row (by `type`).
3. It opens the target sheet, finds column indexes, filters rows, and returns selected cells.

## API

Endpoint pattern:

```
GET https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec?type={TYPE}&value={VALUE}
```

Query parameters:

| Name | Required | Description |
|------|----------|-------------|
| `type` | Yes | Key that selects a config row in the config sheet |
| `value` | Yes | Exact cell text to match in the filter column. Cells holding numbers or dates never match |

Responses:

Success:
```json
{
  "result": "done",
  "data": [["col1", "col2"], ["row2col1", "row2col2"]]
}
```

Error:
```json
{ "result": "error", "error": "Request failed." }
```

## Configuration

You need two spreadsheets (they can be the same file):

1. Config spreadsheet (its ID stored in a Script Property)
2. Target data spreadsheet(s)

In the config spreadsheet create a sheet named `config` with columns:

| expired | type | sheetId | sheetName | filterHeader | retrieveHeaders |
|---------|------|---------|-----------|--------------|-----------------|
| (blank or ☑) | key_for_api | target_sheet_id | SheetTabName | HeaderToFilter | colA,colB,colC |

Rules:

- A row is active while `expired` is empty or an unchecked checkbox. Any other value disables it
- `type` must be unique
- `retrieveHeaders` is a comma list (spaces around names are ignored)

Script Property to set (Apps Script editor: Project Settings > Script properties):

| Name | Value |
|------|-------|
| `SPREADSHEET_ID_CONFIG` | The config spreadsheet ID |

## Build & Deploy

See the [root README](../../README.md#commands). The app name is `fetch-from-sheet`.

## Quick Test

```bash
curl "https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec?type=my_type&value=SomeValue"
```

Expect JSON with `result` = `done` or `error`.

## Error Cases (Examples)

The response never tells the cause; it is only logged. To see it, set the same parameters in
`_doGet` and run that function in the Apps Script editor:

| Situation | Logged message |
|-----------|---------------|
| Missing `type` or `value` | `Invalid parameter.` |
| Missing script property | `Invalid script properties.` |
| Config row not found | `Specified type not found.` |
| Target sheet missing | `Sheet not found.` |
