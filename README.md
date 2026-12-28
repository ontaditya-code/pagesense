# PageSense

A screen reader can read the words on a textbook page. It cannot see the diagram. PageSense describes the whole page for visually impaired students, including diagrams, arrows, tables and graphs, and reads it aloud.

**[Try the online demo](https://ontaditya-code.github.io/pagesense/)**. AI answers are switched off there, because a public page cannot keep an API key secret. The sample page and text reading work.

![The PageSense page](docs/home.png)

- **Add a photo or PDF page.** Printed text is read in the browser.
- **Get an explanation** that keeps what is visible apart from what it probably means, and says what could not be read.
- **Ask follow-up questions** about the page.
- **English and Hindi**, with adjustable speech speed.
- **Works with a keyboard and a screen reader.** Progress and errors are announced.

## Try it without a key

Choose **Try a sample page**. It shows a made-up page about the water cycle with an explanation written in advance. Asking questions and reading your own pages need the API key.

## Run it

Needs Node.js 22.13 or newer and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
npm install
cp .env.example .env     # then add your key
npm run dev
```

To publish it on Vercel, import this repo and add `GEMINI_API_KEY` as an environment variable.

## How it works

1. `src/modules/pdf.js` turns the chosen PDF page into an image. The rest of the PDF stays on your device.
2. `src/modules/ocr.js` reads the printed text in the browser with Tesseract.js.
3. A Vercel function (`api/`) sends the page image and that text to Gemini. The key stays on the server.
4. `src/modules/speech.js` reads the answer aloud with the browser's own voices.

**Privacy:** the page image and its text go to Google's Gemini API. PageSense does not save them and asks Gemini not to store them.

## Limits

- AI can misread a diagram. Important facts should be checked against the book.
- Hindi speech needs a Hindi voice on the device.
- It still needs testing with visually impaired students. Their feedback matters more than any feature here.

## Tests

`npm test`

## Credits

Made by Aditya Kumar. The tests, some fixes and this README were made with help from an AI assistant (Claude Code).
