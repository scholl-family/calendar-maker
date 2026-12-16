# Family Calendar Maker

A large-print yearly family wall calendar maker: a cover, two pages per month (a big picture and a collage beside the month grid), an optional dedication letter (right after the cover with a facing photo page, or just before the back cover), and a back cover. It exports a letter-size PDF in wall-calendar order for double-sided printing and spiral binding.

It runs as plain static HTML, CSS, and native ES modules with **no build step**, plus bundled libraries in `lib/` (`html2canvas`, `jsPDF`, and `heic2any` loaded on demand), so it deploys directly on GitHub Pages.

## Explore two 2027 calendars

Open **My calendars** to try either example. Each downloads its pictures the first time you open it. The app saves your edits separately for each example and keeps their pictures out of your personal library.

### The Bennetts

Choose **Look at an example calendar · The Bennetts** to explore *Close to Home*, a fictional family's year. The pictures total about 15 MB.

Try changing the verse on March's waterfall, the speech bubble on April's kite day, or the graduation photos in May's empty squares. To restore the original design, open **More options → Start [month] over → Go back to the example page**. Important dates are shared across the pages of that calendar and stay as you edited them.

The [example data](examples/bennett/calendar.json) and [individual pictures](examples/bennett/photos/) ship with the app. Use **Back up this calendar** for a portable file with the pictures included. The illustrations and family snapshots are synthetic. The verses are selections from the King James Version.

### Ground Crew

Choose **Look at an example calendar · Ground Crew** to follow Daniel from Navy boot camp to the P-3 Orion flight line. See the Jacksonville hangar in March, the northern lights over Keflavík in April, and an engine start in October. The side panels pair everyday scenes with short memories.

The [calendar](examples/ground-crew/calendar.json) credits Daniel Scholl on both covers and uses first names for his shipmates. Its [36 pictures](examples/ground-crew/photos/) total about 14 MB and were recreated with AI from memories and reference photographs. You can edit a page, restore its original layout, or save the whole example with **Back up this calendar**.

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

## Designing a month

- **My calendars** offers 2026 through 2035. Changing the open year keeps that calendar’s photos and notes. **Start another year from this one** makes a separate copy with fresh monthly photo spots and day squares. Older backups keep their original year when opened.
- On the **Calendar page**, select a collage photo and choose **Make this the main photo**. Preview it at either end of the collage, adjust spacing and white borders, and leave space for a message. **Keep words with photo** links unlocked text boxes that start on the photo. **Swap with another photo** exchanges the pictures and their captions while keeping the frames in place.
- **Lock** under **More options** holds a collage frame in place when fitting photos. Fixed presets are available when all frames are unlocked and the pictures fit. Arrow keys move a selected photo one step, or ten with Shift. Hold Alt or Option while dragging to skip snapping.
- **Pictures in empty squares** holds up to six pictures. Pick the start or end of the grid, change the order and adjust each crop. When the dates change, the strip tries the other end if needed. Pictures marked **Off page** stay in the backup. Choose **Own row** to reserve a full row, or move any artwork that covers the space. Loose photos from older calendars stay put until you choose to move them into the strip.
- Transparent pictures keep their clear background and start without a white border. Reimport the original if an older copy already has a solid background.
- On the **Picture page**, **Allow two lines** wraps a long caption. Use **Make PDF to print** and then **Review just** the open month to check and export it on its own. The overlap check measures picture and text bounds, so a transparent corner can trigger a warning.

## Saving & Backups
- Each year is stored as its own calendar (**My calendars**) in browser IndexedDB; the picture library is shared across years.
- Use **Back up this calendar** in **My calendars** now and then to download a `.json` copy that **Open a backup copy** can restore on any computer. The app also asks the browser to keep its saved data, and offers a backup after each PDF.
- A calendar's look (month colors, month-name fonts, frames, caption boxes, day numbers and note size) is stored with the calendar. Calendars made before looks existed are frozen as **Before looks**, so changing the defaults never reflows them. **Save my look** keeps a look for use on other calendars.

## Publishing on GitHub Pages
Settings → Pages → Build and deployment → Deploy from a branch → `main` / root.

## Printing
The print review checks every page first. Anything that would be missing on paper (a picture that won't load, words cut off in a day, a list, a caption or past the page edge, a date that doesn't exist) must be fixed or knowingly accepted; everything else is listed as worth a look. **Print at home** and **Send to a print shop** use the same layout, with the 0.6in binding margin outside the page; the print shop file is sharper. Print double-sided with **Flip on long edge**, and use **Make a 3 page test PDF** before printing everything.
