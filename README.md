# Family Calendar Maker

A large-print yearly family wall calendar maker: a cover, two pages per month (a big picture and a collage beside the month grid), an optional dedication letter with a facing photo page (right after the cover, or just before the back cover), and a back cover. It exports a letter-size PDF in wall-calendar order for double-sided printing and spiral binding.

It runs as plain static HTML, CSS, and native ES modules with **no build step**, plus bundled libraries in `lib/` (`html2canvas`, `jsPDF`, and `heic2any` loaded on demand), so it deploys directly on GitHub Pages.

## Explore three 2027 calendars

The app opens on **My calendars**, where all three examples sit under **Examples to look at**. Each downloads its pictures the first time you open it. The app saves your edits separately for each example and keeps their pictures out of your personal library.

### The Bennetts

Open **The Bennetts** to explore *Close to Home*, a fictional family's year. The pictures total about 15 MB.

Try changing the verse on March's waterfall, the speech bubble on April's kite day, or the graduation photos in May's empty squares. To restore the original design, open **More options → Start [month] over → Go back to the example page**. Important dates are shared across the pages of that calendar and stay as you edited them.

The [example data](examples/bennett/calendar.json) and [individual pictures](examples/bennett/photos/) ship with the app. Use **Save a backup copy** on My calendars for a portable file with the pictures included. The illustrations and family snapshots are synthetic. The verses are selections from the King James Version.

### Ground Crew

Open **Ground Crew** to follow Daniel from Navy boot camp to the P-3 Orion flight line. See the Jacksonville hangar in March, the northern lights over Keflavík in April, and an engine start in October. The side panels pair everyday scenes with short memories.

The [calendar](examples/ground-crew/calendar.json) credits Daniel Scholl on both covers and uses first names for his shipmates. Its [36 pictures](examples/ground-crew/photos/) total about 14 MB and were recreated with AI from memories and reference photographs. You can edit a page, restore its original layout, or save the whole example with **Save my practice copy**.

### Ellie & Eddie

Open **Ellie & Eddie** to spend a year with two Cavalier King Charles Spaniels. Ellie is a small Texas girl who keeps her paws dry, carries sticks like a cigar, and barks squirrels up trees. Eddie is a Washington boy who jumps into every puddle, creek, and kiddie pool and would rather skip the car ride. See March split down the middle between them, the Oregon coast and a campfire in August, and Sheriff Eddie and a Howl-o-ween parade in October.

This example shows off the most design tools: every frame and photo shape, split, stacked, three and four picture layouts, speech bubbles, tilted snapshots, watercolor stickers, a picture strip, face photos on birthdays, and a movable birthday list. Every photo appears only once. Its [77 pictures](examples/ellie-and-eddie/photos/) total about 29 MB and were made with AI from photographs of the real dogs, so it takes a little longer to open the first time. You can edit a page, restore its original layout, or save the whole example with **Save my practice copy**.

## Structure
- `index.html` — page shell
- `css/` — `base.css`, `chrome.css` (header, panels, dialogs), `home.css` (My calendars), and `sheet.css` (printable 1100×850 calendar pages & export rules)
- `js/core/` — utilities, palettes/layouts, starting looks, icons, dates/holidays, Bible lookup, sample art
- `js/state/` — shared state, calendar models/migrations, IndexedDB wrapper, persistence and saved files, undo history
- `js/render/` — photo shape compositing and sheet rendering
- `js/ui/` — My calendars home, side panel, drag/resize interactions, dialogs, overview, collapsible panels
- `js/pdf/` — pre-print check and PDF generation
- `js/features/` — plugin registry for future decorations (stickers, curved titles, borders)
- `bible/` — Berean Standard Bible and King James text, [sources and rebuild steps](bible/README.md)
- `lib/` — vendored third-party libraries

## Running Locally & Testing
```bash
npm run dev        # starts local server at http://127.0.0.1:4173
npm run test:unit  # fast Node unit tests (dates, migrations, saved files, model)
npm test           # runs unit tests + headless Chrome end-to-end tests
```
*(First time running E2E tests: run `npm install` to install dev-only `puppeteer-core`. `node_modules/` is gitignored and never deployed to GitHub Pages.)*

## Designing a month

- **Add a Bible verse** puts a Berean Standard Bible or King James verse on the page without retyping it. Type where it is (John 3:16, Psalm 23), type a few words you remember, or browse the books. **Use part of it** keeps only the words you pick. The verse arrives as ordinary words, sized to fit, and can be changed like any other.
- **My calendars** offers 2026 through 2035. **Change its name or year** keeps that calendar’s photos and notes. **Start a new calendar** copies one of yours into a separate calendar with fresh monthly photo spots and day squares, or starts fresh with a look. Older saved files keep their original year when opened.
- On the **Calendar page**, select a collage photo and choose **Make this the main photo**. Preview it at either end of the collage, adjust spacing and white borders, and leave space for a message. **Keep words with photo** links unlocked text boxes that start on the photo. **Swap with another photo** exchanges the pictures and their captions while keeping the frames in place.
- On the **Calendar page**, **Calendar squares** has **Photos and calendar**. **Joined** frames both sides in one block of the month's color, using the darker of the banner and photo background; **Apart** leaves white paper between them. New calendars start joined, except in the Editorial and Simple looks. Calendars made earlier stay apart until you choose otherwise.
- **Lock** under **More for this photo** holds a collage frame in place when fitting photos. Fixed presets are available when all frames are unlocked and the pictures fit. Arrow keys move a selected photo one step, or ten with Shift. Hold Alt or Option while dragging to skip snapping.
- **Pictures in empty squares** holds up to six pictures. Pick the start or end of the grid, change the order and adjust each crop. When the dates change, the strip tries the other end if needed. Pictures marked **Off page** stay in the saved file. Choose **Own row** to reserve a full row, or move any artwork that covers the space. Loose photos from older calendars stay put until you choose to move them into the strip.
- Transparent pictures keep their clear background and start without a white border. Reimport the original if an older copy already has a solid background.
- On the **Picture page**, **Allow two lines** wraps a long caption. Use **Print** and then **Just January** (or whichever month is open) to check and export it on its own. The overlap check measures picture and text bounds, so a transparent corner can trigger a warning.

## Saving
- Each calendar is kept in browser IndexedDB as you work, and **My calendars** shows them all with their covers. The picture library is shared across calendars.
- **Back up** in the header, or **Save a backup copy** and **Back up all my calendars** on My calendars, downloads a `.json` file with the pictures included. Each card says whether its latest changes are in a backup copy. **Open a backup copy** brings calendars back from a file on any computer or iPad, always beside the ones already there and never over them. The app also asks the browser to keep its data, and offers to save after each PDF.
- A calendar's look (month colors, month-name fonts, frames, caption boxes, day numbers and note size) is stored with the calendar. Calendars made before looks existed are frozen as **Before looks**, so changing the defaults never reflows them. **Save my look** keeps a look for use on other calendars.

## Publishing on GitHub Pages
Settings → Pages → Build and deployment → Deploy from a branch → `main` / root.

## Printing
The print review checks every page first. Anything that would be missing on paper (a picture that won't load, words cut off in a day, a list, a caption or past the page edge, a date that doesn't exist) must be fixed or knowingly accepted; everything else is listed as worth a look. **Print at home** and **Send to a print shop** use the same layout, with the 0.6in binding margin outside the page; the print shop file is sharper. On a computer, **Print** opens the browser's own print window with the pages ready, and **Save as PDF** keeps a file instead. The print shop format, tablets and Safari offer only the PDF; Safari 27.3 shifts the pages up the sheet when its print window redraws. Print double-sided with **Flip on long edge**; printing a month with **Just January** (or whichever month is open) first shows whether the back comes out the right way up.

When a computer won't print the PDF properly, **Print**, then **Just January** (or whichever month is open), then the **PDF won't print? Save as pictures** link saves each side of that month as a letter-size 300 dpi JPG with the same margins. It works one month at a time.
