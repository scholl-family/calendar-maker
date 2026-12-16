// Ben's tips, worded for the layout she sees: buttons beside the page, or under it on an iPad.
const K = s => `<span class="k">${s}</span>`;

// [topic, picture, color, [question, answer, lesson number?]]
export function tips(touch) {
  const R = touch ? 'under the page' : 'on the right';
  const L = touch ? 'across the top' : 'on the left';
  const c = touch ? 'tap' : 'click';
  const C = touch ? 'Tap' : 'Click';
  const here = touch ? 'iPad' : 'computer';
  return [
    ['Getting started', '00-porch.jpg', '#f3e2bf', [
      ['How do I try things without spoiling my calendar?', `${C} your calendar's name at the top, like ${K('2027 calendar')}, then ${K('Look at an example calendar · The Bennetts')}. Nothing you do in the example touches your own calendar.`, 1],
      ['How do I go to another month?', `${C} the month in the list of months ${L}. To see the whole year at once, ${c} ${K('All pages')}.`, 1],
      ['Where did my calendar go?', `${C} the button at the top, next to Calendar Maker. It says ${K('Example calendar')} while you are in the example, or your calendar's name, like ${K('2027 calendar')}. Every calendar you have made is listed there; ${c} yours to go back to it. Your laptop and your iPad each keep their own calendars.`],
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
      ['Is my work saved?', `Yes, it saves by itself in this browser on this ${here}. If someone clears this browser's history and data, it can be lost. So now and then ${c} your calendar's name at the top and choose ${K('Back up this calendar')}.`]]],
    ['Printing', '12-star.jpg', '#e3eeec', [
      ['How do I see it hanging on the wall?', `${C} ${K('All pages')}, then ${K('Preview on the wall')}.`],
      ['The print shop wants a PDF. How?', `${C} ${K('Make PDF to print')} at the top right.`],
      ['It says a picture may look blurry. What do I do?', 'That photo is small for its spot. Use a bigger copy of the picture, or make its spot smaller. Pictures sent by text or email are often shrunk, so ask for the full-size picture.']]],
    ['On an iPad', '04-kite.jpg', '#e6ecf3', [
      ['Where are the buttons on an iPad?', `On an iPad the list of months runs across the top, and the buttons sit under the page. Don't see them? Tap ${K('Tools')} above the page.`],
      ['How do I zoom in?', 'Pinch the page with two fingers. Pinch inside a photo to zoom the photo.'],
      ['My calendar is on my laptop. How do I get it on the iPad?', `Each one keeps its own calendars. On the laptop, click your calendar's name at the top and choose ${K('Back up this calendar')}. Send that file to the iPad. Then on the iPad, tap your calendar's name at the top and choose ${K('Open a backup copy')}.`]]]
  ];
}
