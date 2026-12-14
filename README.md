# Family Calendar Maker

A large-print yearly family wall calendar maker: a cover, two pages per month (a big picture and a collage beside the month grid), an optional dedication letter (right after the cover with a facing photo page, or just before the back cover), and a back cover. It exports a letter-size PDF in wall-calendar order for double-sided printing and spiral binding.

It runs as plain static HTML, CSS, and native ES modules with **no build step**, plus bundled libraries in `lib/` (`html2canvas`, `jsPDF`, and `heic2any` loaded on demand), so it deploys directly on GitHub Pages.

## Structure
- `index.html` — page shell
- `css/` — `base.css`, `chrome.css` (header, panels, dialogs), and `sheet.css` (printable 1100×850 calendar pages & export rules)
- `js/core/` — utilities, palettes/layouts, starting looks, icons, dates/holidays, sample art
- `js/state/` — shared state, calendar models/migrations, IndexedDB wrapper, persistence/backups, undo history
- `js/render/` — photo shape compositing and sheet rendering
- `js/ui/` — side panel, drag/resize interactions, dialogs, overview, collapsible panels
- `js/pdf/` — pre-print check and PDF generation
- `js/features/` — plugin registry for future decorations (stickers, curved titles, borders)
- `lib/` — vendored third-party libraries

## Running Locally & Testing
```bash
npm run dev        # starts local server at http://127.0.0.1:4173
npm run test:unit  # fast Node unit tests (dates, migrations, backups, model)
npm test           # runs unit tests + headless Chrome end-to-end tests
```
*(First time running E2E tests: run `npm install` to install dev-only `puppeteer-core`. `node_modules/` is gitignored and never deployed to GitHub Pages.)*

## Saving & Backups
- Each year is stored as its own calendar (**My calendars**) in browser IndexedDB; the picture library is shared across years.
- Use **Back up this calendar** in **My calendars** now and then to download a `.json` copy that **Open a backup copy** can restore on any computer. The app also asks the browser to keep its saved data, and offers a backup after each PDF.
- A calendar's look (month colors, month-name fonts, frames, caption boxes, day numbers and note size) is stored with the calendar. Calendars made before looks existed are frozen as **Before looks**, so changing the defaults never reflows them. **Save my look** keeps a look for use on other calendars.

## Publishing on GitHub Pages
Settings → Pages → Build and deployment → Deploy from a branch → `main` / root.

## Printing
The print review checks every page first. Anything that would be missing on paper (a picture that won't load, words cut off in a day, a list, a caption or past the page edge, a date that doesn't exist) must be fixed or knowingly accepted; everything else is listed as worth a look. **Print at home** and **Send to a print shop** use the same layout, with the 0.6in binding margin outside the page; the print shop file is sharper. Print double-sided with **Flip on long edge**, and use **Make a 3 page test PDF** before printing everything.
