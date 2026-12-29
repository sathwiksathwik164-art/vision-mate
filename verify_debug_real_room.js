import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('==================================================');
console.log('REAL BROWSER DEBUG & VERIFICATION SUITE');
console.log('Browser:', executablePath);
console.log('==================================================\n');

async function run() {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    defaultViewport: { width: 1280, height: 720 },
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--no-sandbox',
      '--disable-setuid-sandbox'
    ]
  });

  const page = await browser.newPage();
  const consoleLogs = [];
  const spokenResponses = [];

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
    await new Promise((r) => setTimeout(r, 2000));

    // 1. Verify YOLO HUD
    console.log('\n--- 1. Checking YOLO HUD Overlay ---');
    const hudStatus = await page.evaluate(() => {
      const hud = document.querySelector('body');
      return {
        hasHud: hud?.innerText?.includes('YOLO: READY'),
        bodyText: hud?.innerText?.substring(0, 300)
      };
    });
    console.log('YOLO HUD READY:', hudStatus.hasHud);

    // 2. Trigger "Scan objects" command
    console.log('\n--- 2. Triggering "Scan objects." Voice Command ---');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:yolo-scan'));
    });
    await new Promise((r) => setTimeout(r, 3000));

    // Check spoken response from speechSynthesis
    const spoken = await page.evaluate(() => window.__spokenUtterances || []);
    console.log('Spoken utterances recorded:', spoken);

    // Check bounding box elements in DOM
    console.log('\n--- 3. Verifying Bounding Box Rendering in DOM ---');
    const boxCount = await page.evaluate(() => {
      const boxes = document.querySelectorAll('.border-cyan-400, .border-emerald-400');
      return boxes.length;
    });
    console.log(`DOM Bounding Boxes rendered: ${boxCount}`);

    // Take screenshot
    await page.screenshot({ path: 'real_room_test_screenshot.png' });
    console.log('Screenshot saved to real_room_test_screenshot.png');

    // 4. Test Target Search: "Find my phone"
    console.log('\n--- 4. Testing Target Search: "Find my phone" ---');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:yolo-search', { detail: { target: 'phone' } }));
    });
    await new Promise((r) => setTimeout(r, 2500));

    const finalSpoken = await page.evaluate(() => window.__spokenUtterances || []);
    console.log('Final spoken utterances:', finalSpoken);

  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    await browser.close();
  }
}

run();
