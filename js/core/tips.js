// Ben's tips, worded for the layout she sees: buttons beside the page, or under it on an iPad.
const K = s => `<span class="k">${s}</span>`;

// [topic, picture, color, [question, answer, lesson number?]]; an answer may be a list of paragraphs, where a nested list is numbered steps.
export function tips(touch) {
  const R = touch ? 'under the page' : 'on the right';
  const L = touch ? 'across the top' : 'on the left';
  const c = touch ? 'tap' : 'click';
  const C = touch ? 'Tap' : 'Click';
  const here = touch ? 'iPad' : 'computer';
  const dl = touch ? 'Files' : 'Downloads';
  return [
    ['Getting started', '00-porch.jpg', '#f3e2bf', [
      ['How do I try things without spoiling my calendar?', `${C} ${K('My calendars')} at the top, then open ${K('The Bennetts')} under ${K('Examples to look at')}. Nothing you do in an example touches your own calendars.`, 1],
      ['How do I go to another month?', `${C} the month in the list of months ${L}. To see the whole year at once, ${c} ${K('All pages')}.`, 1],
      ['Where did my calendar go?', `${C} ${K('My calendars')} at the top, next to Calendar Maker. Under it is the name of the calendar you have open. Every calendar you have made sits there with its cover; ${c} ${K('Open')} under yours to go back to it. Your laptop and your iPad each keep their own calendars.`],
      ['Why did the buttons change?', `The buttons ${R} always show what you can do with the thing you last ${touch ? 'tapped' : 'clicked'}. ${C} off the page to get the main buttons back.`],
      ['How do I start my own calendar?', `While you are in the example, press ${K('Start my own calendar')} ${R}.`]]],
    ['Bible verses and words', '03-falls.jpg', '#e3eeec', [
      ['How do I put a Bible verse on a picture?', `Go to the month's ${K('Picture page')}, ${c} ${K('Add words')} ${R}, and type or paste the verse.`],
      ['How do I change the words?', `${touch ? 'Double-tap' : 'Double-click'} the words and type. Or ${c} them once and change them in ${K('Your words')} ${R}.`],
      ['How do I make words bigger or fancier?', `${C} the words, then ${K('A+ Bigger')}, or try a style like ${K('Ribbon')} or ${K('Bubble')}.`]]],
    ['Pictures', '02-pair.jpg', '#f7e3e1', [
      ['How do I add my pictures?', `${C} ${K('Add a photo')} ${R}, or ${K('Add several photos at once')} (on some pages it says ${K('Fill empty photo spots')}). Pictures you have already brought in wait under ${K('My pictures')}.`],
      ['How do I get pictures from my phone or email?', `Save them to this ${here} first. In an email, ${c} the picture and choose ${touch ? 'Save' : 'Download'}. Then use ${K('Add a photo')}.`],
      ['How do I move a picture or words?', `Drag it where you want it, then ${c} off the page to let go.`, 1],
      ['How do I make a photo a heart, or tilt it?', `${C} a photo in a collage or on the cover, then open ${K('Size, shape &amp; touch-up')} ${R}.${touch ? ' To tilt or turn it, tap it, then twist it with two fingers.' : ''} A month's one big picture can be moved and zoomed, but not shaped.`],
      ['How do I take a picture off?', `${C} the picture, then press ${K('Remove this photo')} at the bottom of the buttons ${R}. For a month's big picture it says ${K('Remove the big picture')}. Changed your mind? Press ${K('Undo')}.`]]],
    ['Birthdays and days', '01-winter.jpg', '#e6ecf3', [
      ['How do I add a birthday?', `${C} ${K('Important dates')} ${L}. Add it once and it comes back every year. You can also paste a list from Excel or an email.`],
      ['How do I write on a day?', `Go to the month's ${K('Calendar page')} and ${c} the day.`]]],
    ['Colors and looks', '07-beacon.jpg', '#f3e2bf', [
      ['How do I change the colors of the whole calendar?', `${C} ${K('Looks &amp; themes')} ${L}.`]]],
    ['Mistakes and saving', '11-table.jpg', '#f7e3e1', [
      ['I made a mistake. How do I take it back?', `Press ${K('Undo')} at the top. Each press takes back one more change.`],
      ['How do I clear a month and start it fresh?', `${C} off the page first, then open ${K('More options')} ${R} and press ${K('Start this month over')}. Then choose ${K('Start with a blank page')}. It clears both sides of that month: pictures, words and day notes. Your important dates stay. In the example you can choose ${K('Go back to the example page')} instead. Changed your mind? Press ${K('Undo')}.`, 1],
      ['Is my work saved?', `Your changes are kept by themselves in this browser on this ${here}. If someone clears this browser's history and data, they can be lost. So now and then press ${K('Save')} at the top. It keeps a file of your calendar in ${touch ? 'Files' : 'Downloads'}.`]]],
    ['Printing', '12-star.jpg', '#e3eeec', [
      ['How do I see it hanging on the wall?', `${C} ${K('All pages')}, then ${K('Preview on the wall')}.`],
      ['How do I print it at home?', touch
        ? `Tap ${K('Print')} at the top right, then ${K('Save as PDF')}, and save it to Files. Open it there, tap the Share button and choose <b>Print</b>.`
        : [[`Click ${K('Print')} at the top right, then the ${K('Print')} button that says how many pages.`,
          `When the pages are ready, click ${K('Open the print window')}.`,
          'Choose your printer. If it asks, choose <b>Landscape</b>.',
          'Choose <b>Print on both sides</b>. Leave it on <b>Flip on long edge</b>.',
          'Press <b>Print</b>.'],
        `To try one month first, click ${K('Just this page')} before you print. If you only see ${K('Save as PDF')}, as in Safari, save it, open the file and print it from there with the same choices.`]],
      ['The print shop wants a PDF. How?', `${C} ${K('Print')} at the top right, tick ${K('Print shop format')}, then press ${K('Save as PDF')}. When it is ready, press ${K('Save to ' + dl)}. The file name ends in print_shop.`],
      ['How do I order it from FedEx Office (Kinko\'s)?', [
        'Make the print shop PDF first. Then:',
        [`Press ${K('Order at FedEx Office')} in the window that says your PDF is ready. Or go to <b>office.fedex.com</b> and choose <b>Copies &amp; Custom Documents</b>.`,
          `Press <b>Upload a file</b> and pick the PDF from ${dl}.`,
          'Choose the settings in the next question.',
          'Press <b>Add to cart</b> and pick the store where you will collect it.'],
        'One calendar costs about $40. Most orders are ready the same day or the next.']],
      ['Which settings do I choose at FedEx Office?', [
        ['Size <b>8.5" x 11"</b> and <b>Landscape</b>. It picks these by itself.',
          'Paper: <b>Laser (80 lb.)</b>, under Professional White Papers. It is the paper FedEx uses for its own calendars.',
          '<b>Full Color</b> and <b>Double-Sided</b>.',
          'Binding: <b>Coil</b>. Then set <b>Front Binding Covers</b> and <b>Back Binding Covers</b> to <b>None</b>. FedEx adds a clear plastic cover and a black back on its own, and they would hide your cover and back page.',
          `Additional Print Instructions: paste the note. Press ${K('Copy the note')} in the window that says your PDF is ready.`],
        'The note asks for the spiral on the top long edge, so the pages flip up, and a hole for hanging.']],
      ['How do I get a hole to hang it?', 'The note asks the print shop to drill one small hole in the middle of the bottom edge. Every page leaves that spot blank, so if the store can\'t drill it, punch it yourself: close the calendar, spiral at the top, and punch in the middle of the bottom edge, a few pages at a time, lining each one up with the first hole.'],
      ['I would rather order at the store. What do I ask for?', `Bring the PDF on a memory stick, or email it to the store. Ask for <b>letter size, landscape, full color, both sides, on 80 lb laser paper</b>, with a <b>coil on the top long edge</b>, <b>no plastic covers</b>, and <b>one hanging hole</b> in the middle of the bottom edge.`],
      ['The PDF won\'t print right. What else can I try?', `Save the page as a picture instead. Go to the month, ${c} ${K('Print')}, then ${K('Just this page')}, then ${K('PDF won\'t print? Save as pictures')} at the bottom.`],
      ['It says a picture may look blurry. What do I do?', 'That photo is small for its spot. Use a bigger copy of the picture, or make its spot smaller. Pictures sent by text or email are often shrunk, so ask for the full-size picture.']]],
    ['On an iPad', '04-kite.jpg', '#e6ecf3', [
      ['Where are the buttons on an iPad?', `On an iPad the list of months runs across the top, and the buttons sit under the page. Don't see them? Tap ${K('Tools')} above the page.`],
      ['How do I zoom in?', 'Pinch the page with two fingers. Pinch inside a photo to zoom the photo.'],
      ['My calendar is on my laptop. How do I get it on the iPad?', `Each one keeps its own calendars. On the laptop, open the calendar and click ${K('Save')} at the top. Send that file to the iPad. Then on the iPad, tap ${K('My calendars')} and choose ${K('Open a saved calendar')}.`]]]
  ];
}
