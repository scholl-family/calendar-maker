# Tests

- `tests/unit/core.test.js` — fast Node unit tests (`node:test`) covering dates, holidays/Advent, date list parsing, calendar models/migrations, next-year cloning, finished-mark signatures, icons, and the feature registry.
- `tests/e2e/calendar.test.js` — headless Chrome end-to-end tests (`puppeteer-core`) running against the local static server (`scripts/dev-server.js`) with synthetic PNG images generated on the fly. Covers zero console errors, no side-panel button spillover, collapsible panels, photo upload/captions/persistence, Important dates validation, non-mutating overview/print-check, and real PDF export.

## Running
```bash
npm run test:unit   # no dependencies needed
npm install         # installs dev-only puppeteer-core
npm test            # runs both unit and E2E suites
```

Set `CHROME_PATH` if Chrome is installed in a non-standard location.

*(Legacy one-off prototype scripts from earlier development remain in `tests/*.js` for reference.)*
