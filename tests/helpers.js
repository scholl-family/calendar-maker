import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import puppeteer from 'puppeteer-core';
import { createStaticServer } from '../scripts/dev-server.js';

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found. Set CHROME_PATH environment variable.');
}

export async function startTestServer() {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

export async function launchBrowser() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'calmaker-test-'));
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: 'new',
    userDataDir,
    args: ['--no-sandbox', '--disable-gpu']
  });
  return {
    browser,
    cleanup: async () => {
      await browser.close();
      fs.rmSync(userDataDir, { recursive: true, force: true });
    }
  };
}

// Create a real solid-color PNG file on disk (no external image fixtures needed).
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

export function writeSyntheticPng(filePath, width = 800, height = 600, rgb = [180, 90, 70]) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const row = Buffer.alloc(1 + width * 3);
  row[0] = 0;
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = rgb[0];
    row[2 + x * 3] = rgb[1];
    row[3 + x * 3] = rgb[2];
  }
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
  fs.writeFileSync(filePath, png);
  return filePath;
}

// The app opens on My calendars; most tests want a calendar open in the editor.
export async function startFirst(page) {
  await page.waitForSelector('#home [data-h="first"]');
  await page.$eval('#home [data-h="first"]', (b) => b.click());
  await page.waitForFunction(() => !document.body.classList.contains('homeview') && document.querySelector('#strip button[data-m="12"]'));
}

export async function openExampleFromHome(page, id) {
  if (!await page.evaluate(() => document.body.classList.contains('homeview'))) {
    await page.$eval('#calbtn', (b) => b.click());
    await page.waitForFunction(() => document.body.classList.contains('homeview'));
  }
  await page.waitForSelector(`#home [data-open="ex:${id}"]`);
  await page.$eval(`#home [data-open="ex:${id}"]`, (b) => b.click());
}
