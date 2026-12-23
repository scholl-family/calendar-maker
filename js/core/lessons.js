// "At June's Table": short lessons in which June finishes a page of the Bennett example while her son Ben shows her how.
// A lesson with ready: true has lesson.mp4, poster.jpg, captions.vtt and lesson.json in lessons/<id>/.
export const LESSON_ROOT = new URL('../../lessons/', import.meta.url);
export const lessonFile = (id, name) => new URL(`${id}/${name}`, LESSON_ROOT).href;
export const examplePhoto = name => new URL(`../../examples/bennett/photos/${name}`, import.meta.url).href;

export const LESSONS = [
  { id: '01-close-to-home', title: 'Close to Home', where: 'Getting around', page: 12, pic: '00-porch.jpg', len: '5:24', ready: true,
    learn: 'Open the Bennett example from My calendars, see the whole year in All pages, meet the two sides of every month, and find out that nothing you try can spoil it.',
    tryIt: 'Click All pages and visit March. Look at both sides, then go back to the Cover. Move something, click off the page to let go, and put it back. Then click My calendars to come home.',
    notes: ['On <b>My calendars</b>, click <b>The Bennetts</b>, then <b>Open</b>. <b>My calendars</b> up top brings you home', '<b>All pages</b> shows the whole year', 'Every month has two sides: <b>Picture page</b> and <b>Calendar page</b>', 'Made a mess? Click off the page, then <b>More options</b> → <b>Start cover over</b> → <b>Go back to the example page</b>'] },
  { id: '02-the-day-owen-got-soaked', title: 'The day Owen got soaked', where: 'Changing words', page: 2, pic: '03-falls.jpg', len: '4:15', ready: true,
    learn: 'Finish a verse, change its size and lettering, move it, and use Undo.',
    tryIt: 'Open March in the example. Click the verse and add a word in Your words. Click A− Smaller, then Undo. Click the verse again, pick Letters, then click Done.',
    notes: ['Click the verse, then type in <b>Your words</b>', '<b>A− Smaller</b> makes the letters smaller. <b>Undo</b> takes back the last step', '<b>Letters</b>: Elegant reads well for Scripture', 'Drag the blue tag to move the words, then click <b>Done</b>'] },
  { id: '03-fifty-years-same-song', title: 'Fifty years, same song', where: 'Shaping photos', page: 1, pic: '02-pair.jpg', len: '4:45', ready: true,
    learn: 'Swap two photos, turn one into a heart, tilt a photo, and frame faces inside a photo.',
    tryIt: 'Open February in the example. Click the car photo, then Size, shape & touch-up. Click a shape. Undo puts it back. Click a photo, then try Scrapbook tilt.',
    notes: ['Drag one photo onto another to <b>swap</b> them', '<b>Size, shape & touch-up</b>: click <b>Heart</b>, then click <b>White border</b> to take it off', 'Click a photo, then <b>Left</b> or <b>Right</b> for a <b>Scrapbook tilt</b>', '<b>Move & zoom inside frame</b>: click <b>Zoom in</b>, slide the photo, then <b>Done framing photo</b> and <b>Done</b>'] },
  { id: '04-more-string-dad', title: 'More string, Dad!', where: 'Words and bubbles', page: 3, pic: '04-kite.jpg', len: '3:54', ready: true,
    learn: 'Add words right on the page, rescue words that disappear, make a speech bubble, and caption a photo.',
    tryIt: 'Open April in the example, then Calendar page. Click Add words and type something. Under Quick styles, click Bubble. Drag the blue tag so the point aims where you like.',
    notes: ['Click <b>Add words</b>, then type right on the page', 'Pick a <b>Color</b>. If the words disappear, click <b>Make them easy to read</b>', '<b>Quick styles</b>: click <b>Bubble</b>, then move it till the point finds whoever\'s talking', 'Click the photo, then type in <b>Caption on the photo</b>'] },
  { id: '05-whose-birthday-is-it', title: 'Whose birthday is it?', where: 'Birthdays and dates', page: 0, pic: '01-winter.jpg', len: '4:12', ready: true,
    learn: 'Paste the family\'s birthdays into Important dates once, check what it found, and let every month carry them, year after year.',
    tryIt: 'Open Important dates, on the left. Click Paste from Excel or email, and type a few birthdays, one per line. Click Add these to the list, check what it found, then click Add these. Click the circle under Pic and choose a face, then click Done and find a birthday on its month.',
    notes: ['<b>Important dates</b>, then <b>Paste from Excel or email</b>. Click in the box, Control V', 'Click <b>Add these to the list</b>. Check it, then click <b>Add these 12</b>', 'Birthdays come back every year. A note on a day stays with its year', 'Click the circle under <b>Pic</b>, and choose a face'] },
  { id: '06-front-steps-to-the-stage', title: 'From the front steps to the stage', where: 'Collages', page: 4, pic: '05-lagoon.jpg', len: '3:10',
    learn: 'Add several photos at once, arrange a collage, and place decorations.',
    tryIt: 'Open May and try Collage arrangement.' },
  { id: '07-a-hymn-for-the-road', title: 'A hymn for the road', where: 'Days and squares', page: 7, pic: '08-music.jpg', len: '3:00',
    learn: 'Write on a day, add symbols, and fill empty squares with pictures.',
    tryIt: 'Open August and tap a day.' },
  { id: '08-three-generations-one-beach', title: 'Three generations, one beach', where: 'Colors and looks', page: 6, pic: '07-beacon.jpg', len: '2:50',
    learn: 'Match colors to a photo, choose a frame, and save your own look.',
    tryIt: 'Open July and try Match your photo.' },
  { id: '09-the-one-just-after', title: 'The one just after', where: 'Letter and family page', page: 14, pic: 'portraits-1.jpg', len: '2:50',
    learn: 'Add a dedication letter and change a family portrait.',
    tryIt: 'Open the Dedication page.' },
  { id: '10-leave-the-porch-light-on', title: 'Leave the porch light on', where: 'Printing', page: 11, pic: '12-star.jpg', len: '3:10',
    learn: 'Preview it on the wall, check every page, print, and save it to a file.',
    tryIt: 'Click All pages, then Preview on the wall.' },
  { id: '11-one-peel-no-breaks', title: 'One peel. No breaks.', where: 'Your own calendar', page: 8, pic: '09-apples.jpg', len: '2:50',
    learn: 'Start your own calendar, bring in your pictures, and carry it to next year.',
    tryIt: 'Go to My calendars and click Start a new calendar when you are ready.' }
];

const KEY = 'calmaker-lessons-watched';
export function watched() {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); }
}
export function markWatched(id) {
  try { const w = watched(); w.add(id); localStorage.setItem(KEY, JSON.stringify([...w])); } catch { /* storage may be unavailable */ }
}
