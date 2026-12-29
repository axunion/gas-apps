# GAS Simple Uploader

Google Apps Script (GAS) web app for uploading files to a Google Drive folder.

## How It Works

1. You send someone a link with a key: `https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec?k={KEY}`.
2. `doGet` serves `index.html`, where they pick one file of up to 50 MB. If the key is unknown
   or expired, it serves `invalidLink.html` instead.
3. The page encodes the file in base64 and calls `uploadFile` through `google.script.run`.
4. `uploadFile` checks the key, the size, and the daily limits, saves the file to the configured
   folder, and emails you.

All links together accept 12 files and 500 MB a day (Asia/Tokyo). An upload that fails while
saving still counts.

Anyone who has a working link can upload files of any type, and they use your Drive storage.
Be careful when opening uploaded files. If a link leaks, delete its script property.

The UI follows [DESIGN.md](DESIGN.md).

## Configuration

Script Properties to set (Apps Script editor: Project Settings > Script properties):

| Name | Value |
|------|-------|
| `UPLOAD_FOLDER_ID` | The ID of the Drive folder to save files to |
| `NOTIFY_EMAIL` | The address to notify of each upload |
| `LINK_<name>` | `<key>,<last valid day>`, such as `3f9c…,2027-01-31`. One property per link |

`USAGE` is written by the app to count today's uploads.

### Creating a link

1. Generate a key with `openssl rand -hex 16`. A key needs at least 16 letters, digits,
   `-`, or `_`; other links are ignored.
2. Add a `LINK_<name>` property. The name appears in the notification, so use the person or
   purpose, such as `LINK_TANAKA`.
3. Send the URL with `?k=<key>` at the end.

## Build & Deploy

See the [root README](../../README.md#commands). The app name is `simple-uploader`.

To authorize the script after a scope is added, run `uploadFile` in the Apps Script editor. It
stops at the key check, so nothing is saved.

## Error Cases (Examples)

The page only tells visitors that the link is invalid or that the daily limit is reached. Any
other cause is only logged. To see it, open Executions in the Apps Script editor. Logs from
anonymous visits may be missing there unless the script is linked to a standard Google Cloud
project; in that case, check the script properties and the folder first:

| Situation | Logged message |
|-----------|---------------|
| Empty data or file name, a name with line breaks or text direction controls, a name or type over 255 characters, or a value that is not a string | `Invalid parameter.` |
| Missing script property | `Invalid script properties.` |
| Folder missing or not accessible | The error from `DriveApp` |
| File over 50 MB | `The file is too large.` |
| Daily limit reached | `Daily limit reached: link='...'` |
| Broken `USAGE` (delete it to recover; the count restarts) | A JSON error |
| Malformed `LINK_<name>` | `LINK_... is ignored: use "<key>,<YYYY-MM-DD>".` |
| Notification not sent (the file is saved) | The error from `MailApp` |
