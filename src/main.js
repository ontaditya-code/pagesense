import './style.css';
import { validateFile, prepareForAI } from './modules/upload.js';
import { runOCR, OCR_LANGS } from './modules/ocr.js';
import { explainPage, askPage } from './modules/ai.js';
import { loadPdf, renderPage } from './modules/pdf.js';
import * as speech from './modules/speech.js';
import { SAMPLE_EXPLANATION, SAMPLE_TEXT, sampleImage } from './sample.js';

const $ = (id) => document.getElementById(id);
const state = { blob: null, label: '', img: null, ocr: '', explanation: '', pdf: null, url: null, busy: false };

// ---------- helpers ----------
function announce(msg) {
  const live = $('live');
  live.textContent = '';
  setTimeout(() => { live.textContent = msg; }, 60);
}
function setStatus(msg, progress) {
  $('status').textContent = msg;
  const p = $('prog');
  if (progress == null) p.hidden = true;
  else { p.hidden = false; p.value = progress; }
}
function showError(msg) {
  const e = $('error');
  e.textContent = msg;
  e.hidden = false;
  announce('Error: ' + msg);
}
function clearError() { $('error').hidden = true; $('error').textContent = ''; }
const lang = () => $('lang').value;

// While a page is being read, it must not be swapped for another one: the answer would land on the wrong page.
function setBusy(busy) {
  state.busy = busy;
  for (const id of ['analyse', 'ask-btn']) $(id).disabled = busy || !state.blob;
  for (const id of ['file', 'pdf-load', 'sample']) $(id).disabled = busy;
}

// ---------- language + voices ----------
for (const [code, l] of Object.entries(speech.LANGS)) $('lang').add(new Option(l.name, code));
for (const [code, name] of Object.entries(OCR_LANGS)) $('ocr-lang').add(new Option(name, code));
const ocrSpeechCode = () => ($('ocr-lang').value === 'eng' ? 'en' : 'hi');

function refreshVoices() {
  const sel = $('voice');
  const list = speech.voicesFor(lang());
  sel.innerHTML = '';
  list.forEach((v) => sel.add(new Option(`${v.name} (${v.lang})`, v.voiceURI)));
  const name = speech.LANGS[lang()].name;
  $('voice-note').textContent = !speech.supported
    ? 'This browser does not support speech playback.'
    : list.length ? '' : `No ${name} voice is installed in this browser, so audio is unavailable for this language. The text is still shown on screen.`;
  updateListenButtons();
}
function chosenVoice(code) {
  const list = speech.voicesFor(code);
  return list.find((v) => v.voiceURI === $('voice').value) || list[0] || null;
}
function updateListenButtons() {
  document.querySelectorAll('[data-listen]').forEach((b) => {
    const key = b.dataset.listen;
    const hasText = key === 'ocr' ? Boolean(state.ocr) : Boolean(state.explanation);
    const code = key === 'ocr' ? ocrSpeechCode() : lang();
    b.disabled = !hasText || !speech.voicesFor(code).length;
  });
}
speech.onVoicesChanged(refreshVoices);
$('lang').addEventListener('change', refreshVoices);
$('ocr-lang').addEventListener('change', updateListenButtons);
$('rate').addEventListener('input', () => { $('rate-out').textContent = Number($('rate').value).toFixed(1) + 'x'; });

function say(text, code) {
  const voice = chosenVoice(code);
  if (!voice) return showError('No matching voice is available for this language.');
  clearError();
  speech.speak(text, { voice, rate: Number($('rate').value), onError: showError });
}
document.querySelectorAll('[data-listen]').forEach((b) =>
  b.addEventListener('click', () => {
    const key = b.dataset.listen;
    say(key === 'ocr' ? state.ocr : state.explanation, key === 'ocr' ? ocrSpeechCode() : lang());
  }));
$('pause').addEventListener('click', speech.pause);
$('resume').addEventListener('click', speech.resume);
$('stop').addEventListener('click', speech.stop);

// ---------- upload + PDF ----------
function setPage(blob, label) {
  speech.stop();
  if (state.url) URL.revokeObjectURL(state.url);
  state.blob = blob; state.label = label; state.img = null; state.ocr = ''; state.explanation = '';
  state.url = URL.createObjectURL(blob);
  $('preview').src = state.url;
  $('preview').alt = 'Preview of the uploaded page: ' + label;
  $('preview-cap').textContent = label;
  $('preview-box').hidden = false;
  $('explain').textContent = 'Nothing yet. Choose "Read and explain this page".';
  $('ocr').textContent = 'Nothing yet.';
  $('log').innerHTML = '';
  $('analyse').disabled = false;
  $('ask-btn').disabled = false;
  updateListenButtons();
  announce('Page loaded: ' + label);
}

$('file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  clearError();
  const err = validateFile(file);
  if (err) { e.target.value = ''; return showError(err); }
  $('pdf-box').hidden = true;
  state.pdf = null;
  if (file.type === 'application/pdf') {
    try {
      setStatus('Opening PDF…');
      state.pdf = await loadPdf(file);
      $('pdf-page').max = state.pdf.numPages;
      $('pdf-page').value = 1;
      $('pdf-count').textContent = `of ${state.pdf.numPages}`;
      $('pdf-box').hidden = false;
      await loadPdfPage();
    } catch (ex) { showError(ex.message); } finally { setStatus(''); }
  } else {
    setPage(file, file.name);
  }
});

$('sample').addEventListener('click', async () => {
  clearError();
  try {
    const image = await sampleImage();
    $('pdf-box').hidden = true;
    state.pdf = null;
    setPage(image, 'Sample page: The Water Cycle');
    state.ocr = SAMPLE_TEXT;
    state.explanation = SAMPLE_EXPLANATION;
    $('ocr').textContent = SAMPLE_TEXT;
    $('explain').textContent = SAMPLE_EXPLANATION;
    updateListenButtons();
    announce('Sample page loaded. The explanation and text are ready.');
  } catch (ex) { showError(ex.message); }
});

async function loadPdfPage() {
  const n = Number($('pdf-page').value);
  if (!state.pdf || !Number.isInteger(n) || n < 1 || n > state.pdf.numPages) {
    return showError(`Enter a page number from 1 to ${state.pdf?.numPages ?? 1}.`);
  }
  clearError();
  try {
    setStatus(`Rendering page ${n}…`);
    setPage(await renderPage(state.pdf, n), `PDF page ${n} of ${state.pdf.numPages}`);
  } catch (ex) { showError(ex.message); } finally { setStatus(''); }
}
$('pdf-load').addEventListener('click', loadPdfPage);

// ---------- analyse ----------
$('analyse').addEventListener('click', async () => {
  if (!state.blob || state.busy) return;
  setBusy(true); clearError(); speech.stop();
  $('explain').textContent = 'Working…';
  try {
    setStatus('Reading printed text…', 0);
    try {
      state.ocr = await runOCR(state.blob, $('ocr-lang').value, (p) => setStatus(`Reading printed text… ${p}%`, p));
      $('ocr').textContent = state.ocr || 'No printed text was detected on this page.';
    } catch {
      state.ocr = '';
      $('ocr').textContent = 'Text extraction failed. The AI explanation may still work.';
      showError('Text extraction failed. If you chose Hindi, check your internet connection (language data must download). Continuing with the AI explanation.');
    }
    setStatus('Understanding diagrams and layout with AI…');
    $('prog').removeAttribute('value'); $('prog').hidden = false;
    state.img = state.img || await prepareForAI(state.blob);
    state.explanation = await explainPage({ ...state.img, language: lang(), ocrText: state.ocr });
    $('explain').textContent = state.explanation;
    setStatus('Done.');
    announce('Analysis complete. Explanation and extracted text are ready.');
  } catch (ex) {
    $('explain').textContent = 'The explanation could not be created.';
    showError(ex.message);
    setStatus('');
  } finally {
    $('prog').hidden = true;
    setBusy(false);
    updateListenButtons();
  }
});

// ---------- ask your page ----------
const SUGGESTIONS = [
  'Explain this diagram.',
  'What do these arrows mean?',
  'Explain this in simple Hindi.',
  'Summarise this page.',
];
SUGGESTIONS.forEach((s) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn secondary', textContent: s });
  b.addEventListener('click', () => { $('q').value = s; $('ask-form').requestSubmit(); });
  $('chips').append(b);
});

$('ask-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const question = $('q').value.trim();
  if (!question || !state.blob || state.busy) return;
  setBusy(true); clearError();
  const turn = document.createElement('div');
  turn.className = 'turn';
  const q = Object.assign(document.createElement('p'), { className: 'q', textContent: 'You asked: ' + question });
  const a = Object.assign(document.createElement('p'), { className: 'a', textContent: 'Thinking…' });
  turn.append(q, a);
  $('log').prepend(turn);
  try {
    state.img = state.img || await prepareForAI(state.blob);
    const wantsHindi = /hindi|हिंदी|हिन्दी/i.test(question);
    const code = wantsHindi ? 'hi' : lang();
    const text = await askPage({ ...state.img, question, language: code, ocrText: state.ocr });
    a.textContent = 'Answer: ' + text;
    const listen = Object.assign(document.createElement('button'), { type: 'button', className: 'btn secondary', textContent: 'Listen to answer' });
    if (speech.voicesFor(code).length) listen.addEventListener('click', () => say(text, code));
    else listen.disabled = true;
    turn.append(listen);
    $('q').value = '';
  } catch (ex) {
    a.textContent = 'This question could not be answered.';
    showError(ex.message);
  } finally {
    setBusy(false);
  }
});

refreshVoices();

// Safety net: show unexpected failures instead of failing silently.
window.addEventListener('unhandledrejection', (e) => {
  e.preventDefault();
  showError('Something went wrong: ' + (e.reason?.message || 'unknown error') + '. Please try again.');
});
