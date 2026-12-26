# Bible text

The verses behind **Add a Bible verse**. The app downloads these two files the first time the verse window opens, never at startup.

| File | Translation | Source | Terms |
| --- | --- | --- | --- |
| `bsb.json` | Berean Standard Bible | [bsb_usfm.zip](https://bereanbible.com/bsb_usfm.zip) from the publisher, November 2026 | Dedicated to the public domain ([terms](https://berean.bible/terms.htm)) |
| `kjv.json` | King James Version | `eng-kjv2006` USFM from [eBible.org](https://ebible.org/find/details.php?id=eng-kjv2006) | Public domain outside the United Kingdom |

In the United Kingdom the King James Version is covered by Crown letters patent, and printing it or bringing printed copies into the country needs permission.

## Format

`{ "source": "...", "books": [book][chapter][verse] }`, with the 66 books in the usual order. A newline marks a line of poetry. A verse the translation leaves out is an empty string, so verse numbers stay right. Headings, psalm titles and footnotes are not included.

## Rebuild

Download and unzip both USFM sources into empty folders, then:

```bash
node scripts/build-bible.js <bsb_usfm folder> <eng-kjv2006_usfm folder>
node --test tests/unit/bible.test.js
```
