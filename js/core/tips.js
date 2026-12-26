// Ben's tips, worded for the layout and the device she has: the layout follows the window's width, printing and files follow the device.
const K = s => `<span class="k">${s}</span>`;

// [topic, picture, color, [question, answer, lesson number?]]; an answer may be a list of paragraphs, where a nested list is numbered steps.
// narrow: months across the top and buttons under the page. touch: an iPad, which saves a PDF instead of printing.
export function tips(narrow, touch = narrow) {
  const R = narrow ? 'under the page' : 'on the right';
  const L = narrow ? 'across the top' : 'on the left';
  const c = touch ? 'tap' : 'click';
  const C = touch ? 'Tap' : 'Click';
  const here = touch ? 'iPad' : 'computer';
  const dl = touch ? 'Files' : 'Downloads';

  const moving = ['How do I move my calendars to another computer, browser or iPad?', [
    'Each one keeps its own calendars, so carry them across in a file:',
    [`Where your calendars are now, ${c} ${K('My calendars')}, then ${K('Back up all my calendars')}.`,
      'Send that file to the other computer or iPad. If you are only changing browsers, it is already there.',
      `In the new place, open Calendar Maker and choose ${K('Open a backup copy')}. Pick the file.`],
    'Then keep working in the new place. Changes in one do not show up in the other.']];

  const device = touch
    ? ['On an iPad', '04-kite.jpg', '#e6ecf3', [
      ['Where are the buttons on an iPad?', `Hold the iPad upright and the months run across the top, with the buttons under the page. Turn it sideways on a bigger iPad and they move to the left and right. Don't see the buttons? Tap ${K('Tools')} above the page.`],
      ['How do I zoom in?', 'Pinch the page with two fingers. Pinch inside a photo to zoom the photo.'],
      moving]]
    : ['On this computer', '04-kite.jpg', '#e6ecf3', [
      ['Which browser should I use?', [
        `Chrome is the best one. ${K('Print')} goes straight to your printer. Microsoft Edge can do that too. In Safari you save a PDF first and print that.`,
        'Pick one and stay with it. Each browser keeps its own calendars, so they will not show up if you switch.']],
      ['Can Calendar Maker have its own window, like an app?', [
        'Yes, in Chrome. You only do this once:',
        ['Open Calendar Maker in Chrome.',
          'Click the three dots at the top right of Chrome.',
          'Choose <b>Cast, save, and share</b>, then <b>Install Calendar Maker</b>. It may say <b>Install page as app</b>.',
          'Click <b>Install</b>.'],
        'After that, open it from its heart picture, with your other apps. The calendars you made in Chrome are already in it.',
        'If you ever uninstall it, leave <b>Also delete data from Chrome</b> unticked. That box erases your calendars.']],
      ['Everything is too small. How do I make it bigger?', `Hold down <b>Ctrl</b> and press <b>+</b>. On a Mac, hold <b>Command</b>. Press <b>0</b> instead of + to go back. To make only the page bigger, click ${K('Bigger')} above it.`],
      moving]];

  return [
    ['Getting started', '00-porch.jpg', '#f3e2bf', [
      ['How do I try things without spoiling my calendar?', `${C} ${K('My calendars')} at the top, then open ${K('The Bennetts')} under ${K('Examples to look at')}. Nothing you do in an example touches your own calendars.`, 1],
      ['How do I start my own calendar?', `${C} ${K('My calendars')} at the top, then the card with the big plus sign. Your first one starts right away. After that, pick the year and choose a copy or a fresh start.`],
      ['How do I make next year\'s calendar?', `${C} ${K('My calendars')} and pick this year's calendar. Press the button that starts the next year from this one, then the big button that copies it. Your cover, birthdays, colors and verses come along. Each month's photos and day notes are cleared, ready for new ones. This year's calendar stays just as it is.`],
      ['How do I go to another month?', `${C} the month in the list ${L}. To see the whole year at once, ${c} ${K('All pages')}.`, 1],
      ['How do I keep track of what is done?', `When a month is the way you want it, press ${K('Mark January finished')}, or whichever month it is, at the end of the buttons ${R}. Press it again to take the mark off. ${K('All pages')} shows how many are finished. You can still change a finished month.`],
      ['Why did the buttons change?', `The buttons ${R} always show what you can do with the thing you last ${touch ? 'tapped' : 'clicked'}. ${C} off the page to get the main buttons back.`],
      ['Where did my calendar go?', `${C} ${K('My calendars')} at the top. Every calendar you have made sits there with its cover. ${C} ${K('Open')} under yours. Not there? You may be in a different browser, or on a different computer or iPad. Each one keeps its own calendars.`]]],
    ['Bible verses and words', '03-falls.jpg', '#e3eeec', [
      ['How do I put a Bible verse on a picture?', `Go to the month's ${K('Picture page')}, ${c} ${K('Add a Bible verse')} ${R}, and type where it is, like John 3:16, or a few words you remember. Choose ${K('Add to page')}, then drag it where you want it.`],
      ['How do I change the words?', `${touch ? 'Double-tap' : 'Double-click'} the words and type. Or ${c} them once and change them in ${K('Your words')} ${R}.`, 2],
      ['How do I make words bigger or fancier?', `${C} the words, then ${K('A+ Bigger')}. Try a style like ${K('Ribbon')} or ${K('Bubble')}, or pick different ${K('Letters')}. ${K('Elegant')} suits a verse.`, 2],
      ['My words are hard to read on the picture. What can I do?', `${C} the words and look ${R} for ${K('Make them easy to read')}. Don't see it? Pick another ${K('Color')}, or open ${K('More for these words')} and put a box behind the words.`, 4],
      ['How do I put words under a picture?', `For a month's big picture, ${c} the colored band under it and type. For a smaller photo, ${c} the photo and type in ${K('Caption on the photo')} ${R}.`, 4],
      ['How do I add a letter to the family?', `${C} off the page, then open ${K('More options')} ${R}. Choose ${K('Add a letter right after the cover')} or ${K('Add a letter before the back cover')}. Type your letter there, or leave the page blank and write it by hand after it prints.`]]],
    ['Pictures', '02-pair.jpg', '#f7e3e1', [
      ['How do I add my pictures?', `${C} ${K('Add a photo')} ${R}. For a lot at once, use ${K('Add several photos at once')}, or ${K('Fill empty photo spots')} when the page has empty spots. Pictures you have already brought in wait under ${K('My pictures')}.`],
      ['How do I get pictures from my phone or email?', touch
        ? `In an email, press and hold the picture and choose <b>Save</b>. Then tap ${K('Add a photo')} and pick it.`
        : `Email them to yourself from the phone. If it asks what size, choose <b>Actual Size</b> so they print sharp. Open the email on this computer, download the pictures, then click ${K('Add a photo')}. They will be in Downloads.`],
      ['Someone\'s head is cut off. How do I fix it?', `${C} the photo, then ${K('Move &amp; zoom inside frame')} ${R}. Slide the photo until everyone shows, then press ${K('Done framing photo')}. For a month's big picture the button says ${K('Move the picture inside the frame')}.`, 3],
      ['How do I move a photo or words?', `Drag it where you want it, then ${c} off the page to let go. A month's one big picture stays put, but you can slide it inside its frame.`, 1],
      ['How do I swap two photos?', `On the ${K('Calendar page')}, drag one photo right onto the other. They trade places.`, 3],
      ['How do I fit more photos on a page?', `On the ${K('Picture page')}, ${c} ${K('Picture arrangement')} ${R}. On the ${K('Calendar page')}, ${c} ${K('Collage arrangement')}. Pick one you like. Your photos stay.`],
      ['How do I make a photo a heart, or tilt it?', `${C} a photo in a collage or on the cover, then open ${K('Size, shape &amp; touch-up')} ${R}.${touch ? ' You can also tilt it by twisting it with two fingers.' : ''} This doesn't work on a month's one big picture.`, 3],
      ['How do I take a picture off?', `${C} the picture, then press ${K('Remove this photo')} at the bottom of the buttons ${R}. For a month's big picture it says ${K('Remove the big picture')}. The photo stays in ${K('My pictures')}.`]]],
    ['Birthdays and days', '01-winter.jpg', '#e6ecf3', [
      ['How do I add a birthday?', `${C} ${K('Important dates')} ${L}, then ${K('Add a line')}. Add it once and it comes back every year. You can also paste a whole list from Excel or an email.`, 5],
      ['How do I put a face on a birthday?', `${C} ${K('Important dates')} ${L}. Find the person, ${c} the circle under <b>Pic</b>, and choose a photo.`, 5],
      ['How do I write on a day?', `Go to the month's ${K('Calendar page')}, ${c} the day, and type. A note is for this year only. To keep it, press ${K('Every year')} under the note.`],
      ['How do I put a picture or symbol on a day?', `On the ${K('Calendar page')}, ${c} the day. Then choose ${K('Add a picture')} or ${K('Add a symbol')} ${R}.`],
      ['My note does not fit in the square. What can I do?', `Use fewer words, or ${c} the day and press ${K('Give the calendar more room')} ${R}. That makes all the squares wider.`],
      ['How do I take off a holiday I don\'t want?', `${C} ${K('Important dates')} ${L}, then ${K('Holidays')}, and ${c} the ones you don't want. To hide it on just one day, ${c} the day and press ${K('Hide it')}.`]]],
    ['Colors and looks', '07-beacon.jpg', '#f3e2bf', [
      ['How do I change the colors of the whole calendar?', `${C} ${K('Looks &amp; themes')} ${L} and pick a look. Your words and photos stay where they are. Don't like it? Open it again and press ${K('Go back to my old look')}.`],
      ['How do I change the colors of one month?', `Go to the month and find <b>Colors</b> ${R}. ${C} the ${K('Main')} box to pick any color, or ${K('More colors')} for ready-made sets.`],
      ['How do I match a month to its picture?', `Go to the month and find <b>Match your photo</b> ${R}. Those colors come from the big picture. ${C} one to use it.`]]],
    ['Mistakes and saving', '11-table.jpg', '#f7e3e1', [
      ['I made a mistake. How do I take it back?', `Press ${K('Undo')} at the top. Each press takes back one more change. ${K('Redo')} puts it back. Undo only remembers until you close Calendar Maker or open another calendar.`, 2],
      ['How do I clear a month and start it fresh?', [
        `${C} off the page first. Open ${K('More options')} ${R}, press ${K('Start this month over')}, then ${K('Start with a blank page')}.`,
        `It clears both sides of that month: pictures, words and day notes. Your important dates stay. In an example you can choose ${K('Go back to the example page')} instead.`], 1],
      ['Is my work saved?', [
        `Yes, as you go. It is kept in this browser, on this ${here}.`,
        `But clearing the browser's history and data can erase it. So press ${K('Back up')} at the top whenever you finish a good day's work. That puts a file with the calendar and its pictures in ${dl}.`]],
      ['How do I get a calendar back from a backup copy?', `${C} ${K('My calendars')}, then ${K('Open a backup copy')}, and look for the file in ${dl}. It is added beside the calendars you have. Nothing is replaced.`]]],
    ['Printing at home', '12-star.jpg', '#e3eeec', [
      ['How do I see it hanging on the wall?', `${C} ${K('All pages')}, then ${K('Preview on the wall')}. It opens on the month you were working on.`],
      ['How do I look at each page big?', `${C} ${K('All pages')}, then ${K('Page through')}. The arrows turn the pages.`],
      ['How do I print it at home?', touch
        ? [[`Tap ${K('Print')} at the top right, then ${K('Save as PDF')}.`,
          `When it is ready, press ${K('Save to Files')}.`,
          'Open it in Files, tap the Share button and choose <b>Print</b>.',
          'Turn on two-sided printing if your printer has it.']]
        : [[`Click ${K('Print')} at the top right, then the ${K('Print')} button that says how many pages.`,
          `When the pages are ready, click ${K('Print')} again.`,
          'Choose your printer and <b>Landscape</b>.',
          'Choose <b>Print on both sides</b> and <b>Flip on long edge</b>. If you don\'t see them, look under <b>More settings</b>.',
          'Press <b>Print</b>.'],
        `Only see ${K('Save as PDF')}? That is Safari. Save it, open the file and print it with the same choices. Or use Chrome, which prints straight away.`]],
      ['How do I test one month first?', [
        `Always worth doing. Go to a month, ${c} ${K('Print')}, then ${K('Just January')}, or whichever month it is, and print it.`,
        'Hold the picture side up and turn the paper over from bottom to top. The calendar side should be right way up. If it is upside down, choose <b>Flip on short edge</b> instead.',
        'If the picture shows through the paper, try a thicker paper, like 32 lb.']],
      ['It says there are things to fix. What do I do?', `${C} ${K('Show me')} next to each one to go right to it. When you have fixed it, press ${K('Back to print review')}. If it only says things are worth a look or not filled in, you can print without changing them.`],
      ['It says a picture may look blurry. What do I do?', 'That photo is small for its spot. Use a bigger copy of the picture, or make its spot smaller. Pictures sent by text or email are often shrunk, so ask for the full-size picture.'],
      ['It didn\'t print right. What else can I try?', [
        ...(touch ? [] : [`Print from a PDF. When the pages are ready, click ${K('Didn\'t print right? Save as PDF')}, then open that file and print it.`]),
        `${touch ? 'Save' : 'Still not right? Save'} the page as pictures. Go to the month, ${c} ${K('Print')}, then ${K('Just January')}, or whichever month it is, then ${K('PDF won\'t print? Save as pictures')} at the bottom.`]]]],
    ['At the print shop', '09-apples.jpg', '#f7e3e1', [
      ['How do I make the file for the print shop?', `${C} ${K('Print')} at the top right, tick ${K('Print shop format')}, then press ${K('Save as PDF')}. When it is ready, press ${K('Save to ' + dl)}. The file name ends in print_shop.`],
      ['How do I order it from FedEx Office (Kinko\'s)?', [
        'Make the print shop file first. Then:',
        [`Press ${K('Order at FedEx Office')} in the window that says your PDF is ready. Or go to <b>office.fedex.com</b> and choose <b>Copies &amp; Custom Documents</b>.`,
          `Press <b>Upload a file</b> and pick the PDF from ${dl}.`,
          'Choose the settings in the next question.',
          'Press <b>Add to cart</b> and pick the store where you will collect it.'],
        'One calendar costs about $40. Most orders are ready the same day or the next. Order one first and look it over before you order the rest.']],
      ['Which settings do I choose at FedEx Office?', [
        ['Size <b>8.5" x 11"</b> and <b>Landscape</b>. It picks these by itself.',
          'Paper: <b>Laser (80 lb.)</b>, under Professional White Papers. It is the paper FedEx uses for its own calendars.',
          '<b>Full Color</b> and <b>Double-Sided</b>.',
          'Binding: <b>Coil</b>. Then set <b>Front Binding Covers</b> and <b>Back Binding Covers</b> to <b>None</b>. FedEx adds a clear plastic cover and a black back on its own, and they would hide your cover and back page.',
          `Additional Print Instructions: paste the note. Press ${K('Copy the note')} in the window that says your PDF is ready.`],
        'The note asks for the spiral on the top long edge, so the pages flip up, and a hole for hanging.']],
      ['I would rather order at the store. What do I ask for?', `Bring the PDF on a memory stick, or email it to the store. Ask for <b>letter size, landscape, full color, both sides, on 80 lb laser paper</b>, with a <b>coil on the top long edge</b>, <b>no plastic covers</b>, and <b>one hanging hole</b> in the middle of the bottom edge.`],
      ['How do I get a hole to hang it?', [
        'The note asks the print shop to drill one small hole in the middle of the bottom edge. Every page leaves that spot blank.',
        'If the store can\'t drill it, punch it yourself. Close the calendar with the spiral at the top. Punch the middle of the bottom edge, a few pages at a time, lining each one up with the first hole.']]]],
    device
  ];
}
