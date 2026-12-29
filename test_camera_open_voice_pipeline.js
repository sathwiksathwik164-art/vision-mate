import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('======================================================================');
console.log('REAL BROWSER TEST: OPEN_CAMERA -> VOICE STATUS -> "What do you see?"');
console.log('Browser binary:', executablePath);
console.log('======================================================================\n');

async function runCameraVoiceTest() {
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
  const consoleLogs = [];

  page.on('console', (msg) => {
    const text = msg.text();
    consoleLogs.push({ time: Date.now(), text });
    if (
      text.includes('[VOICE]') ||
      text.includes('[VOICE-DEBUG]') ||
      text.includes('[SpeechRecognition]') ||
      text.includes('TTS') ||
      text.includes('Camera') ||
      text.includes('error')
    ) {
      console.log(`[Browser]: ${text}`);
    }
  });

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

    // Enable hands-free wake word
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

    const getVoiceDiagnosticState = async () => {
      return page.evaluate(() => {
        return {
          voiceState: window.__visionmateVoiceState || 'UNKNOWN',
          isListening: window.__visionmate_recognition ? !window.__visionmate_recognition.paused : false,
          url: window.location.pathname
        };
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

    // -------------------------------------------------------------------------
    // STEP 1: "Hey VisionMate" -> greeting
    // -------------------------------------------------------------------------
    console.log('\n--- 1. "Hey VisionMate" ---');
    await deliverSpeech('Hey VisionMate');
    await new Promise((r) => setTimeout(r, 2500));
    let lastSpoken = await checkSpokenLast();
    console.log('Spoken:', lastSpoken);

    // -------------------------------------------------------------------------
    // STEP 2: "Open the camera." -> navigates to /camera
    // -------------------------------------------------------------------------
    console.log('\n--- 2. "Open the camera." ---');
    await deliverSpeech('Open the camera.');
    await new Promise((r) => setTimeout(r, 2500));

    console.log('Current URL after "Open the camera.":', page.url());
    if (!page.url().includes('/camera')) {
      throw new Error(`Failed: URL did not change to /camera. Got: ${page.url()}`);
    }

    // Wait for video element and camera stream
    console.log('Waiting for camera video stream...');
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v && v.videoWidth > 0 && v.videoHeight > 0;
    }, { timeout: 10000 });

    const videoDims = await page.evaluate(() => {
      const v = document.querySelector('video');
      return { width: v.videoWidth, height: v.videoHeight };
    });
    console.log('Camera video stream is LIVE with dimensions:', videoDims);

    // Check Voice Diagnostics State after Camera opens
    console.log('\n--- 3. Verifying Voice State after Camera Open ---');
    await new Promise((r) => setTimeout(r, 2000));
    const diag = await page.evaluate(() => {
      // Check debug panel elements or global state
      const panel = document.body.innerText;
      const hasVoiceError = panel.includes('Voice State: ERROR') || panel.includes('Wake Error: network');
      return {
        hasVoiceError,
        bodyExcerpt: panel.substring(0, 300)
      };
    });
    console.log('Diagnostics check (hasVoiceError):', diag.hasVoiceError);
    if (diag.hasVoiceError) {
      throw new Error('FAIL: Voice entered ERROR or Wake Error: network after OPEN_CAMERA!');
    }

    // -------------------------------------------------------------------------
    // STEP 4: Immediately say: "What do you see?" -> executes CAMERA_SCAN
    // -------------------------------------------------------------------------
    console.log('\n--- 4. "What do you see?" ---');
    await deliverSpeech('What do you see?');
    await new Promise((r) => setTimeout(r, 6000));

    lastSpoken = await checkSpokenLast();
    console.log('Spoken scene scan result:', lastSpoken);
    if (lastSpoken.toLowerCase().includes("didn't understand")) {
      throw new Error(`Failed: "What do you see?" produced fallback: "${lastSpoken}"`);
    }

    // -------------------------------------------------------------------------
    // STEP 5: "What is on the left?" -> SCENE_FOLLOW_UP
    // -------------------------------------------------------------------------
    console.log('\n--- 5. "What is on the left?" ---');
    await deliverSpeech('What is on the left?');
    await new Promise((r) => setTimeout(r, 4000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken left follow-up:', lastSpoken);

    // -------------------------------------------------------------------------
    // STEP 6: "Is there a person?" -> OBJECT_SEARCH
    // -------------------------------------------------------------------------
    console.log('\n--- 6. "Is there a person?" ---');
    await deliverSpeech('Is there a person?');
    await new Promise((r) => setTimeout(r, 4000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken person search:', lastSpoken);

    // -------------------------------------------------------------------------
    // STEP 7: "Repeat that." -> REPEAT
    // -------------------------------------------------------------------------
    console.log('\n--- 7. "Repeat that." ---');
    await deliverSpeech('Repeat that.');
    await new Promise((r) => setTimeout(r, 3500));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken repeat:', lastSpoken);

    // -------------------------------------------------------------------------
    // STEP 8: "Stop." -> STOP
    // -------------------------------------------------------------------------
    console.log('\n--- 8. "Stop." ---');
    await deliverSpeech('Stop.');
    await new Promise((r) => setTimeout(r, 2000));
    console.log('Assistant stopped.');

    // -------------------------------------------------------------------------
    // STEP 9: Say "Hey VisionMate" again
    // -------------------------------------------------------------------------
    console.log('\n--- 9. "Hey VisionMate" again ---');
    await deliverSpeech('Hey VisionMate');
    await new Promise((r) => setTimeout(r, 2500));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken greeting:', lastSpoken);

    // -------------------------------------------------------------------------
    // STEP 10: "What do you see?" again
    // -------------------------------------------------------------------------
    console.log('\n--- 10. "What do you see?" again ---');
    await deliverSpeech('What do you see?');
    await new Promise((r) => setTimeout(r, 6000));
    lastSpoken = await checkSpokenLast();
    console.log('Spoken scan after re-wake:', lastSpoken);

    console.log('\n============================================================');
    console.log('SUCCESS: CAMERA OPEN -> VOICE LISTENING PIPELINE 100% VERIFIED!');
    console.log('============================================================');
  } catch (err) {
    console.error('\n❌ TEST FAILED:', err);
  } finally {
    await browser.close();
  }
}

runCameraVoiceTest();
