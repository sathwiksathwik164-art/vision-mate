import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('==================================================');
console.log('REAL BROWSER TEST: ALL THREE VISION MODES');
console.log('Browser:', executablePath);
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
      text.includes('[VISION-DEBUG]') ||
      text.includes('[VISION-ERROR]') ||
      text.includes('[YOLO-TEST]') ||
      text.includes('[YOLO]') ||
      text.includes('RAW YOLO') ||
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
    await new Promise((r) => setTimeout(r, 3000));

    // ========================================================
    // TEST A: AUTO (Smart) Mode -> "Analyze Snapshot"
    // ========================================================
    console.log('\n========================================');
    console.log('TEST A: AUTO (Smart) Mode - Analyze Snapshot');
    console.log('========================================');

    // Click AUTO mode tab button if not already selected
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const autoBtn = buttons.find(b => b.innerText.includes('AUTO') || b.innerText.includes('Auto'));
      if (autoBtn) autoBtn.click();
    });
    await new Promise((r) => setTimeout(r, 500));

    // Click "Analyze Snapshot" button
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const snapBtn = buttons.find(b => b.innerText.includes('Analyze Snapshot') || b.innerText.includes('Analyze'));
      if (snapBtn) snapBtn.click();
    });
    await new Promise((r) => setTimeout(r, 3500));

    let spokenA = await page.evaluate(() => window.__spokenUtterances.slice());
    console.log('Spoken utterances after TEST A:', spokenA);

    // ========================================================
    // TEST B: SCENE Mode -> "Analyze Snapshot"
    // ========================================================
    console.log('\n========================================');
    console.log('TEST B: SCENE Mode - Analyze Snapshot');
    console.log('========================================');

    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const sceneBtn = buttons.find(b => b.innerText.includes('SCENE') || b.innerText.includes('Scene'));
      if (sceneBtn) sceneBtn.click();
    });
    await new Promise((r) => setTimeout(r, 500));

    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const snapBtn = buttons.find(b => b.innerText.includes('Analyze Snapshot') || b.innerText.includes('Analyze'));
      if (snapBtn) snapBtn.click();
    });
    await new Promise((r) => setTimeout(r, 3500));

    let spokenB = await page.evaluate(() => window.__spokenUtterances.slice());
    console.log('Spoken utterances after TEST B:', spokenB);

    // ========================================================
    // TEST C: OBJECTS (YOLO) Mode -> "Detect Objects"
    // ========================================================
    console.log('\n========================================');
    console.log('TEST C: OBJECTS (YOLO) Mode - Detect Objects');
    console.log('========================================');

    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const objBtn = buttons.find(b => b.innerText.includes('OBJECTS') || b.innerText.includes('Objects') || b.innerText.includes('Object'));
      if (objBtn) objBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1000));

    // Click "Detect Objects" or trigger YOLO scan
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const scanBtn = buttons.find(b => b.innerText.includes('Detect Objects') || b.innerText.includes('Scan Objects'));
      if (scanBtn) scanBtn.click();
      else window.dispatchEvent(new CustomEvent('visionmate:yolo-scan'));
    });
    await new Promise((r) => setTimeout(r, 3500));

    let spokenC = await page.evaluate(() => window.__spokenUtterances.slice());
    console.log('Final Spoken utterances across all tests:', spokenC);

  } catch (err) {
    console.error('Error during test:', err);
  } finally {
    await browser.close();
  }
}

run();
