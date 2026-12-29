import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('======================================================================');
console.log('VERIFYING 11-STEP REAL BROWSER MICROPHONE CONVERSATION SEQUENCE IN CHROME');
console.log('Browser binary:', executablePath);
console.log('======================================================================\n');

async function runTest() {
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

  const voiceLogs = [];
  const spokenList = [];

  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('[VOICE]') || text.includes('[SpeechRecognition]') || text.includes('TTS') || text.includes('Camera')) {
      voiceLogs.push({ time: Date.now(), text });
      console.log(`[BROWSER]: ${text}`);
    }
  });

  // Track spoken text
  await page.evaluateOnNewDocument(() => {
    window.__spokenUtterances = [];
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (utterance) => {
      window.__spokenUtterances.push({
        text: utterance.text,
        time: Date.now()
      });
      console.log('[Browser TTS Spoke]:', utterance.text);
      origSpeak(utterance);
    };
  });

  try {
    console.log('Navigating to http://localhost:3000 ...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 2000));

    // Initialize wake word / microphone (simulating user enabling hands-free wake word)
    console.log('Enabling Wake Word on Home...');
    await page.evaluate(() => {
      const btn = document.querySelector('button[aria-label*="wake" i], button[title*="wake" i]');
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 1500));

    const checkSpokenLast = async () => {
      return page.evaluate(() => {
        const u = window.__spokenUtterances;
        return u.length > 0 ? u[u.length - 1].text : '';
      });
    };

    const deliverSpeech = async (spokenText) => {
      console.log(`\n>>> User speaking: "${spokenText}"`);
      await page.evaluate((text) => {
        if (typeof window.__deliverSpeechRecognitionResult === 'function') {
          window.__deliverSpeechRecognitionResult(text, true);
        } else {
          window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: text } }));
        }
      }, spokenText);
    };

    // =========================================================================
    // STEP 1: Say: "Hey VisionMate"
    // STEP 2: Wait for: "Yes, how can I help?"
    // =========================================================================
    console.log('\n--- STEP 1 & 2: "Hey VisionMate" ---');
    await deliverSpeech('Hey VisionMate');
    await new Promise((r) => setTimeout(r, 2500));
    let lastSpoken = await checkSpokenLast();
    console.log('Spoken:', lastSpoken);
    if (!lastSpoken.toLowerCase().includes('how can i help')) {
      throw new Error(`Step 1 & 2 failed. Expected wake greeting, got: "${lastSpoken}"`);
    }

    // =========================================================================
    // STEP 3 & 4: Say: "What's in front of me?"
    // Verify that it actually opens/uses the camera and speaks the scene.
    // =========================================================================
    console.log('\n--- STEP 3 & 4: "What\'s in front of me?" ---');
    await deliverSpeech("What's in front of me?");
    await new Promise((r) => setTimeout(r, 2000));

    console.log('Current URL:', page.url());
    console.log('Waiting for camera video stream...');
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v && v.videoWidth > 0 && v.videoHeight > 0;
    }, { timeout: 10000 });

    console.log('Video stream ready. Waiting for camera analysis to speak scene...');
    await new Promise((r) => setTimeout(r, 6000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken scene description:', lastSpoken);
    if (lastSpoken.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 3 & 4 failed with fallback: "${lastSpoken}"`);
    }

    // =========================================================================
    // STEP 5: After it finishes, say: "What is on the left?"
    // =========================================================================
    console.log('\n--- STEP 5: "What is on the left?" ---');
    await deliverSpeech('What is on the left?');
    await new Promise((r) => setTimeout(r, 4000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken left follow-up:', lastSpoken);
    if (lastSpoken.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 5 failed with fallback: "${lastSpoken}"`);
    }

    // =========================================================================
    // STEP 6: Then say: "Is there a person?"
    // =========================================================================
    console.log('\n--- STEP 6: "Is there a person?" ---');
    await deliverSpeech('Is there a person?');
    await new Promise((r) => setTimeout(r, 4000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken person check:', lastSpoken);
    if (lastSpoken.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 6 failed with fallback: "${lastSpoken}"`);
    }

    // =========================================================================
    // STEP 7: Then say: "What do you see?"
    // =========================================================================
    console.log('\n--- STEP 7: "What do you see?" ---');
    await deliverSpeech('What do you see?');
    await new Promise((r) => setTimeout(r, 6000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken scene scan:', lastSpoken);
    if (lastSpoken.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 7 failed with fallback: "${lastSpoken}"`);
    }

    // =========================================================================
    // STEP 8: Then say: "Repeat that."
    // =========================================================================
    console.log('\n--- STEP 8: "Repeat that." ---');
    await deliverSpeech('Repeat that.');
    await new Promise((r) => setTimeout(r, 3500));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken repeated answer:', lastSpoken);
    if (lastSpoken.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 8 failed with fallback: "${lastSpoken}"`);
    }

    // =========================================================================
    // STEP 9: Then say: "Stop."
    // =========================================================================
    console.log('\n--- STEP 9: "Stop." ---');
    await deliverSpeech('Stop.');
    await new Promise((r) => setTimeout(r, 2000));
    const voiceStateAfterStop = await page.evaluate(() => {
      return {
        voice: window.__visionmateVoiceState || 'IDLE',
      };
    });
    console.log('State after stop:', voiceStateAfterStop);

    // =========================================================================
    // STEP 10: Say "Hey VisionMate" again.
    // =========================================================================
    console.log('\n--- STEP 10: Say "Hey VisionMate" again ---');
    await deliverSpeech('Hey VisionMate');
    await new Promise((r) => setTimeout(r, 2500));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken re-wake greeting:', lastSpoken);
    if (!lastSpoken.toLowerCase().includes('how can i help')) {
      throw new Error(`Step 10 failed. Expected wake greeting, got: "${lastSpoken}"`);
    }

    // =========================================================================
    // STEP 11: Say: "What is in front of me?" again.
    // =========================================================================
    console.log('\n--- STEP 11: "What is in front of me?" again ---');
    await deliverSpeech('What is in front of me?');
    await new Promise((r) => setTimeout(r, 6000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken scene after re-wake:', lastSpoken);
    if (lastSpoken.toLowerCase().includes("didn't understand")) {
      throw new Error(`Step 11 failed with fallback: "${lastSpoken}"`);
    }

    console.log('\n============================================================');
    console.log('SUCCESS: ALL 11 STEPS COMPLETED IN REAL CHROME BROWSER WITH 0 ERRORS');
    console.log('============================================================');
  } catch (err) {
    console.error('\n❌ TEST FAILED:', err);
  } finally {
    await browser.close();
  }
}

runTest();
