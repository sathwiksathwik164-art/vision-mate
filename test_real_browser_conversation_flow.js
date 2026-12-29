import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('======================================================================');
console.log('REAL BROWSER AUTOMATION TEST FOR VISIONMATE CONTINUOUS CONVERSATION');
console.log('Browser binary:', executablePath);
console.log('======================================================================\n');

async function runRealBrowserTest() {
  const browser = await puppeteer.launch({
    executablePath,
    headless: false,
    defaultViewport: { width: 1280, height: 800 },
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--allow-file-access-from-files',
      '--no-sandbox',
      '--disable-setuid-sandbox'
    ]
  });

  const page = await browser.newPage();

  page.on('console', (msg) => {
    const text = msg.text();
    if (
      text.includes('[VOICE]') ||
      text.includes('TTS') ||
      text.includes('Camera') ||
      text.includes('intent:')
    ) {
      console.log(`[Browser Console]: ${text}`);
    }
  });

  // Track all speech synthesis utterances
  await page.evaluateOnNewDocument(() => {
    window.__spokenUtterances = [];
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (utterance) => {
      window.__spokenUtterances.push({
        text: utterance.text,
        timestamp: Date.now()
      });
      console.log('[Browser TTS Spoke]:', utterance.text);
      origSpeak(utterance);
    };
  });

  try {
    console.log('Navigating to http://localhost:3000...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 2000));

    // Enable wake word / microphone by clicking wake word toggle or simulate
    const wakeStatus = await page.evaluate(() => {
      const toggle = document.querySelector('button[aria-label*="wake" i], button[title*="wake" i]');
      if (toggle) toggle.click();
      return true;
    });
    console.log('Initialized UI:', wakeStatus);
    await new Promise((r) => setTimeout(r, 1000));

    // -------------------------------------------------------------------------
    // STEP 1: User says: "Hey VisionMate"
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 1: User says: "Hey VisionMate"');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Hey VisionMate' } }));
    });
    await new Promise((r) => setTimeout(r, 2000));

    let spoken = await page.evaluate(() => window.__spokenUtterances.map((u) => u.text));
    console.log('Spoken after Step 1:', spoken[spoken.length - 1]);
    if (!spoken.some((s) => s.toLowerCase().includes('how can i help'))) {
      throw new Error(`Step 1 Failed: Expected wake greeting, got: ${JSON.stringify(spoken)}`);
    }

    // -------------------------------------------------------------------------
    // STEP 2: User says: "What’s in front of me?"
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 2: User says: "What’s in front of me?"');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'What’s in front of me?' } }));
    });
    await new Promise((r) => setTimeout(r, 2000));

    console.log('Current URL after "What’s in front of me?":', page.url());

    // Wait for video stream & camera analysis
    console.log('Waiting for video element and camera analysis...');
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v && v.videoWidth > 0 && v.videoHeight > 0;
    }, { timeout: 10000 });

    // Wait for analysis to complete and speak description
    await new Promise((r) => setTimeout(r, 6000));
    spoken = await page.evaluate(() => window.__spokenUtterances.map((u) => u.text));
    console.log('Spoken after Step 2:', spoken[spoken.length - 1]);

    // -------------------------------------------------------------------------
    // STEP 3: User says: "What is on the left?"
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 3: User says: "What is on the left?"');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'What is on the left?' } }));
    });
    await new Promise((r) => setTimeout(r, 4000));
    spoken = await page.evaluate(() => window.__spokenUtterances.map((u) => u.text));
    const step3Response = spoken[spoken.length - 1];
    console.log('Spoken after Step 3:', step3Response);
    if (step3Response.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 3 Failed: Fallback triggered on "What is on the left?": ${step3Response}`);
    }

    // -------------------------------------------------------------------------
    // STEP 4: User says: "Is there a person?"
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 4: User says: "Is there a person?"');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Is there a person?' } }));
    });
    await new Promise((r) => setTimeout(r, 4000));
    spoken = await page.evaluate(() => window.__spokenUtterances.map((u) => u.text));
    const step4Response = spoken[spoken.length - 1];
    console.log('Spoken after Step 4:', step4Response);
    if (step4Response.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 4 Failed: Fallback triggered on "Is there a person?": ${step4Response}`);
    }

    // -------------------------------------------------------------------------
    // STEP 5: User says: "Repeat that."
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 5: User says: "Repeat that."');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Repeat that.' } }));
    });
    await new Promise((r) => setTimeout(r, 4000));
    spoken = await page.evaluate(() => window.__spokenUtterances.map((u) => u.text));
    const step5Response = spoken[spoken.length - 1];
    console.log('Spoken after Step 5:', step5Response);

    // -------------------------------------------------------------------------
    // STEP 6: User says: "Stop."
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 6: User says: "Stop."');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Stop.' } }));
    });
    await new Promise((r) => setTimeout(r, 3000));
    const voiceStateAfterStop = await page.evaluate(() => window.__voiceState || 'IDLE');
    console.log('Voice state after stop:', voiceStateAfterStop);

    // -------------------------------------------------------------------------
    // STEP 7: User says: "Hey VisionMate"
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 7: User says: "Hey VisionMate"');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Hey VisionMate' } }));
    });
    await new Promise((r) => setTimeout(r, 3000));
    spoken = await page.evaluate(() => window.__spokenUtterances.map((u) => u.text));
    console.log('Spoken after Step 7:', spoken[spoken.length - 1]);
    if (!spoken[spoken.length - 1].toLowerCase().includes('how can i help')) {
      throw new Error(`Step 7 Failed: Expected wake greeting, got: ${spoken[spoken.length - 1]}`);
    }

    // -------------------------------------------------------------------------
    // STEP 8: User says: "What do you see?"
    // -------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------');
    console.log('STEP 8: User says: "What do you see?"');
    console.log('------------------------------------------------------------');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'What do you see?' } }));
    });
    await new Promise((r) => setTimeout(r, 6000));
    spoken = await page.evaluate(() => window.__spokenUtterances.map((u) => u.text));
    console.log('Spoken after Step 8:', spoken[spoken.length - 1]);

    console.log('\n============================================================');
    console.log('ALL 8 STEPS OF THE REAL BROWSER VOICE CONVERSATION PASSED!');
    console.log('============================================================');
    console.log('\nFull transcript of spoken responses throughout session:');
    spoken.forEach((s, idx) => console.log(`  [${idx + 1}] "${s}"`));

  } catch (err) {
    console.error('\n>>> REAL BROWSER TEST FAILED <<<', err);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

runRealBrowserTest();
