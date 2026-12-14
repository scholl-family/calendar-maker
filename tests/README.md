# Regression tests

Headless-browser scripts (puppeteer-core) that drive `index.html` from disk and print `ok` / `FAIL` lines.
They cover saving and reload, separate calendars per year, the shared picture library, date checks,
backups (including restore in a fresh browser profile), finished marks, and storage-failure handling.

Setup: `npm i puppeteer-core`, then edit the Chrome path and the photo paths at the top of each script
(they were written for the build machine: Chrome at `/usr/bin/google-chrome`, sample photos in `/home/claude/photos`,
the app at `/home/claude/cal/index.html`). Run with `node tests/<name>.test.js`.
