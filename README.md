# Family Calendar Maker

A simple, large-print editor for a family wall calendar: a cover, two pages per month (a big picture and a collage beside the month grid), and a back cover. It prints to a letter-size PDF in wall-calendar order for double-sided printing and spiral binding.

It's a single static page (`index.html`) plus bundled libraries in `lib/` (html2canvas 1.4.1 and jsPDF 2.5.1 for the PDF, and heic2any 0.0.4, MIT, loaded only when an iPhone HEIC photo is added), so it runs on GitHub Pages without a build step.

## Saving
- Each year is its own calendar (**My calendars**); the picture library is shared by all of them. Backups can cover one calendar or all of them.
- The calendar, the list of calendars and the picture library are saved together in one IndexedDB transaction. A picture only counts as added once its data is stored.
- Starting next year's calendar copies this one and never changes it.
- The status at the top says exactly what happened: saved on this computer, saved to the account, or **Not saved** with a button to download a backup.
- On GitHub Pages, work is saved in the browser (IndexedDB) after every change. Use **Save a backup copy** now and then, which downloads a `.json` file that **Open a backup copy** restores.
- When opened as a Claude artifact, work is also saved to the signed-in Claude account.

## Publishing on GitHub Pages
Settings → Pages → Build and deployment → Deploy from a branch → `main` / root.

## Printing
The PDF dialog checks every page first: words that run off the page, days with more writing than fits, pictures too small to print sharply, and dates that don't exist. Print double-sided with **Flip on long edge**, and test with the first 3 pages before printing everything.
