# Family Calendar Maker

A simple, large-print editor for a family wall calendar: a cover, two pages per month (a big picture and a collage beside the month grid), and a back cover. It prints to a letter-size PDF in wall-calendar order for double-sided printing and spiral binding.

It's a single static page (`index.html`) plus two bundled libraries in `lib/` (html2canvas 1.4.1 and jsPDF 2.5.1), so it runs on GitHub Pages without a build step.

## Saving
- On GitHub Pages, work is saved in the browser (IndexedDB) after every change. Use **Save a backup copy** now and then, which downloads a `.json` file that **Open a backup copy** restores.
- When opened as a Claude artifact, work is also saved to the signed-in Claude account.

## Publishing on GitHub Pages
Settings → Pages → Build and deployment → Deploy from a branch → `main` / root.
