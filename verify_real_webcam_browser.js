import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('==================================================');
console.log('REAL WEBCAM LIVE BROWSER VERIFICATION');
console.log('Browser:', executablePath);
console.log('==================================================\n');

async function run() {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    defaultViewport: { width: 1280, height: 720 },
    args: [
      '--use-fake-ui-for-media-stream', // auto-accepts permission prompt
      // Note: NO --use-fake-device-for-media-stream -> accesses REAL WEBCAM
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
      text.includes('[YOLO-TEST]') ||
      text.includes('[YOLO]') ||
      text.includes('RAW YOLO') ||
      text.includes('[VOICE]') ||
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
    console.log('Navigating to http://localhost:3000/camera ...');
    await page.goto('http://localhost:3000/camera', { waitUntil: 'networkidle2', timeout: 30000 });
    // Allow real webcam hardware to start stream and warm up
    await new Promise((r) => setTimeout(r, 3000));

    // Verify video stream dimensions
    const videoDims = await page.evaluate(() => {
      const v = document.querySelector('video');
      return {
        videoWidth: v?.videoWidth,
        videoHeight: v?.videoHeight,
        readyState: v?.readyState,
      };
    });
    console.log('Real Webcam Video stream dimensions:', videoDims);

    // 1. Trigger "Scan objects" on the real webcam feed
    console.log('\n--- Triggering "Scan objects" on Real Webcam Feed ---');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:yolo-scan'));
    });
    await new Promise((r) => setTimeout(r, 4000));

    const spoken = await page.evaluate(() => window.__spokenUtterances || []);
    console.log('Recorded Spoken Speech:', spoken);

    // Check Bounding Boxes in DOM
    const boxes = await page.evaluate(() => {
      const els = document.querySelectorAll('.border-cyan-400, .border-emerald-400');
      return Array.from(els).map(b => ({
        style: b.getAttribute('style'),
        text: b.innerText
      }));
    });
    console.log('DOM Bounding Boxes Count:', boxes.length);
    console.log('DOM Bounding Boxes Data:', boxes);

    // Save screenshot of real camera stream
    await page.screenshot({ path: 'real_webcam_browser_screenshot.png' });
    console.log('Screenshot saved to real_webcam_browser_screenshot.png');

    // 2. Trigger Target Search: "Find my phone"
    console.log('\n--- Triggering Target Search: "Find my phone" ---');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:yolo-search', { detail: { target: 'phone' } }));
    });
    await new Promise((r) => setTimeout(r, 3500));

    const finalSpoken = await page.evaluate(() => window.__spokenUtterances || []);
    console.log('Final Spoken Speech:', finalSpoken);

  } catch (err) {
    console.error('Error during real webcam test:', err);
  } finally {
    await browser.close();
  }
}

run();
