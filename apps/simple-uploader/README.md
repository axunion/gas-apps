# GAS Simple Uploader

Google Apps Script (GAS) web app for uploading files to a Google Drive folder.

## How It Works

1. `doGet` serves `index.html`, where a visitor picks one file of up to 50 MB.
2. The page encodes the file in base64 and calls `uploadFile` through `google.script.run`.
3. `uploadFile` saves the file to the configured folder.

Anyone with the URL can upload files of any type, and they are saved with your account and
use your Drive storage. The 50 MB limit is only checked in the page. Share the URL only with
the people who need it, and be careful when opening uploaded files.

The UI follows [DESIGN.md](DESIGN.md).

## Configuration

Script Properties to set (Apps Script editor: Project Settings > Script properties):

| Name | Value |
|------|-------|
| `UPLOAD_FOLDER_ID` | The ID of the Drive folder to save files to |

## Build & Deploy

See the [root README](../../README.md#commands). The app name is `simple-uploader`.

## Error Cases (Examples)

The page never tells the cause; it is only logged. To see it, open Executions in the Apps
Script editor. Logs from anonymous visits may be missing there unless the script is linked to a
standard Google Cloud project; in that case, check the script property and the folder first:

| Situation | Logged message |
|-----------|---------------|
| Empty data or file name, or a value that is not a string | `Invalid parameter.` |
| Missing script property | `Invalid script properties.` |
| Folder missing or not accessible | The error from `DriveApp` |
