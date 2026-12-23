import { idbPutMany } from './idb.js';
import { app } from './store.js';

// Keep the large, printable photos out of the initial page load. Once opened
// they use the same storage and self-contained backups as imported photos.
// Keep any edits to earlier editions when someone opens the revised example.
export const BENNETT = 'bennett-2027-v3';
export const EXAMPLES = [
  {
    id: BENNETT, previous: ['bennett-2027', 'bennett-2027-v2'], previousLabel: 'Earlier Bennett example',
    folder: 'bennett', prefix: 'img_bennett_', title: 'The Bennetts', label: 'Bennett family',
    cover: '00-porch.jpg', about: 'Close to Home · 2027'
  },
  {
    id: 'ground-crew-2027-v5', previous: ['ground-crew-2027', 'ground-crew-2027-v2', 'ground-crew-2027-v3', 'ground-crew-2027-v4'],
    previousLabel: 'Earlier Ground Crew example',
    folder: 'ground-crew', prefix: 'img_groundcrew_', title: 'Ground Crew', label: 'Ground Crew',
    cover: 'jacksonville.jpg', about: 'A Navy keepsake · 2027'
  },
  {
    id: 'ellie-and-eddie-2027-v3', previous: ['ellie-and-eddie-2027', 'ellie-and-eddie-2027-v2'],
    previousLabel: 'Earlier Ellie & Eddie example',
    folder: 'ellie-and-eddie', prefix: 'img_cavaliers_', title: 'Ellie & Eddie', label: 'Ellie & Eddie',
    cover: '00-cover-bench.jpg', about: 'Two Cavaliers · 2027'
  }
];
export const exampleFor = demo => EXAMPLES.find(ex => ex.id === demo);
export const earlierExampleFor = demo => EXAMPLES.find(ex => ex.previous.includes(demo));
export const examplePicture = (example) => new URL('../../examples/' + example.folder + '/photos/' + example.cover, import.meta.url).href;
export const isBennett = demo => demo === BENNETT || earlierExampleFor(demo)?.id === BENNETT;
const originals = new Map();

async function get(root, path) {
  const response = await fetch(new URL(path, root));
  if (!response.ok) throw new Error('Could not load ' + path);
  return response;
}

async function picture(root, name) {
  const blob = await (await get(root, 'photos/' + name)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function openExample(example, { progress, page } = {}) {
  const root = new URL('../../examples/' + example.folder + '/', import.meta.url);
  if (!originals.has(example.id)) {
    const data = await (await get(root, 'calendar.json?v=' + example.id)).json();
    if (data.state.demo !== example.id) throw new Error('Wrong example calendar');
    originals.set(example.id, data);
  }
  const original = originals.get(example.id);
  const pictureId = name => example.prefix + name.replace(/\.[^.]+$/, '');
  const state = structuredClone(page == null ? original.state : original.state.months[page]);
  const refs = JSON.stringify(state);
  const files = original.files.filter(name => refs.includes('"' + pictureId(name) + '"'));
  const images = {};
  // Limit simultaneous downloads on tablets. No partial example is saved if
  // the connection drops or a file is missing.
  for (let i = 0; i < files.length; i += 6) {
    await Promise.all(files.slice(i, i + 6).map(async name => {
      const id = pictureId(name);
      images[id] = app.imgs[id] || await picture(root, name);
    }));
    progress?.(Object.keys(images).length / files.length);
  }
  const entries = Object.fromEntries(Object.entries(images).map(([id, data]) => ['img:' + id, data]));
  if (!await idbPutMany(entries)) throw new Error('Could not store example photos');
  Object.assign(app.imgs, images);
  return state;
}
