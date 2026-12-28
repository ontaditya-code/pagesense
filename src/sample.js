// A made-up textbook page, so anyone can try PageSense without an API key.
// The explanation was written in advance and is labelled that way on the page.

const text = (x, y, size, value, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${value}</text>`;

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1240" viewBox="0 0 1000 1240" font-family="Georgia, serif" fill="#1a1a1a">
<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>
<rect width="1000" height="1240" fill="#fffdf7"/>
${text(70, 100, 24, 'Chapter 4')}${text(70, 155, 46, 'The Water Cycle', 'font-weight="bold"')}
${text(70, 225, 26, 'Water on Earth is always moving. The Sun heats the sea, and some')}
${text(70, 262, 26, 'water turns into vapour. The vapour rises, cools and forms clouds.')}
${text(70, 299, 26, 'Later it falls as rain and flows back to the sea.')}
<rect x="70" y="350" width="860" height="640" fill="#eaf4fb" stroke="#1a1a1a" stroke-width="2"/>
<circle cx="185" cy="455" r="55" fill="#f6b93b"/>
<g fill="#c3ccd4"><circle cx="560" cy="470" r="48"/><circle cx="620" cy="450" r="60"/><circle cx="690" cy="472" r="48"/><rect x="560" y="470" width="130" height="50"/></g>
<path d="M560 850L760 610L930 800V988H560z" fill="#7d9b6a"/><path d="M72 850H600Q640 900 600 988H72z" fill="#3b7fb5"/>
<g stroke="#1a1a1a" stroke-width="5" fill="none"><path d="M260 830V600" marker-end="url(#a)"/><path d="M330 540Q420 460 495 465" marker-end="url(#a)"/><path d="M720 535L745 600" marker-end="url(#a)"/><path d="M735 700L625 835" marker-end="url(#a)"/></g>
${text(285, 720, 26, 'A  Evaporation')}${text(300, 435, 26, 'B  Condensation')}${text(765, 575, 26, 'C  Rain')}${text(705, 790, 26, 'D  Run-off', 'fill="#fff"')}
${text(155, 545, 24, 'Sun')}${text(120, 930, 28, 'Sea', 'fill="#fff"')}
${text(70, 1035, 24, 'Figure 4.1  How water moves between the sea, the air and the land.', 'font-style="italic"')}
${text(70, 1110, 26, 'Question: What would happen to rainfall if the sea became warmer?')}
</svg>`;

export const SAMPLE_TEXT = `Chapter 4
The Water Cycle
Water on Earth is always moving. The Sun heats the sea, and some water turns into vapour. The vapour rises, cools and forms clouds. Later it falls as rain and flows back to the sea.
A Evaporation. B Condensation. C Rain. D Run-off. Sun. Sea.
Figure 4.1 How water moves between the sea, the air and the land.
Question: What would happen to rainfall if the sea became warmer?`;

export const SAMPLE_EXPLANATION = `This example was written in advance. Your own pages are explained by AI.

Page overview:
This is a page from Chapter 4, about the water cycle. It has a short paragraph, one large diagram and a question.

Text on the page:
Water is always moving. The Sun heats the sea, water becomes vapour, the vapour forms clouds, and rain returns the water to the sea.

Visuals:
The sea is at the bottom left. The Sun is at the top left. A grey cloud is at the top, right of the middle. A green hill is on the right.
Four arrows join them in a loop. Arrow A, Evaporation, points up from the sea. Arrow B, Condensation, curves right towards the cloud. Arrow C, Rain, points down from the cloud to the hill. Arrow D, Run-off, points down the hill towards the sea.

What it means:
The arrows form a circle, which suggests the same water is used again and again.

Not clear or not readable:
Nothing. The page asks what would happen if the sea became warmer, but it does not give the answer.`;

export async function sampleImage() {
  const url = URL.createObjectURL(new Blob([SVG], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 1000, height: 1240 });
    canvas.getContext('2d').drawImage(img, 0, 0);
    return await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('The sample could not be drawn.'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
