import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('==================================================');
console.log('REAL CHROME TEST: VOICE CAMERA NAVIGATION & VISION');
console.log('Browser binary:', executablePath);
console.log('==================================================\n');

async function run() {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    defaultViewport: { width: 1280, height: 720 },
    args: [
      '--use-fake-ui-for-media-stream',
      '--no-sandbox',
      '--disable-setuid-sandbox'
    ]
  });

  const page = await browser.newPage();
  const consoleLogs = [];

  page.on('console', (msg) => {
    const text = msg.text();
    consoleLogs.push(text);
    if (
      text.includes('[VOICE]') ||
      text.includes('[VISION-DEBUG]') ||
      text.includes('[VISION-ERROR]') ||
      text.includes('Speech') ||
      text.includes('[TTS]')
    ) {
      console.log(text);
    }
  });

  await page.evaluateOnNewDocument(() => {
    window.__spokenUtterances = [];
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (utterance) => {
      window.__spokenUtterances.push(utterance.text);
      console.log('[TTS Spoke]:', utterance.text);
      origSpeak(utterance);
    };
  });

  try {
    // 1. Open home page
    console.log('1. Navigating to http://localhost:3000 ...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 2000));

    // 2. Test: "Hey VisionMate, open the camera."
    console.log('\n2. Speaking voice command: "Hey VisionMate, open the camera." ...');
    await page.evaluate(() => {
      if (typeof window.__deliverSpeechRecognitionResult === 'function') {
        window.__deliverSpeechRecognitionResult('hey visionmate open the camera', true);
      } else {
        console.log('Delivering via custom event / voice coordinator');
        window.dispatchEvent(new CustomEvent('visionmate:voice-command', { detail: { text: 'hey visionmate open the camera' } }));
      }
    });
    await new Promise((r) => setTimeout(r, 3000));

    // Verify current URL
    const currentUrl = page.url();
    console.log('Current URL after navigation command:', currentUrl);

    // 3. Test: "What do you see?"
    console.log('\n3. Speaking voice command: "What do you see?" ...');
    await page.evaluate(() => {
      if (typeof window.__deliverSpeechRecognitionResult === 'function') {
        window.__deliverSpeechRecognitionResult('what do you see', true);
      } else {
        window.dispatchEvent(new CustomEvent('visionmate:camera-scan', { detail: { mode: 'scene' } }));
      }
    });
    await new Promise((r) => setTimeout(r, 5000));

    const spoken = await page.evaluate(() => window.__spokenUtterances || []);
    console.log('\nAll recorded TTS Spoken Utterances:');
    spoken.forEach((u, i) => console.log(`  [${i + 1}] "${u}"`));

    // Check DOM for any error banner or toast
    const domStatus = await page.evaluate(() => {
      const body = document.querySelector('body')?.innerText || '';
      return {
        hasKeyMissingBanner: body.includes('Gemini API Key Required'),
        bodySnippet: body.substring(0, 400),
      };
    });
    console.log('\nDOM Key Missing Banner Visible:', domStatus.hasKeyMissingBanner);

  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await browser.close();
  }
}

run();
