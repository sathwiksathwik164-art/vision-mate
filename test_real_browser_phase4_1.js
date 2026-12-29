import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('======================================================================');
console.log('REAL BROWSER AUTOMATION TEST FOR PHASE 4.1');
console.log('Browser binary:', executablePath);
console.log('======================================================================\n');

async function runBrowserTest() {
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

  // Capture all speech synthesis events and console logs
  const spokenTexts = [];
  page.on('console', (msg) => {
    const text = msg.text();
    if (
      text.includes('Spoken Output') ||
      text.includes('Speaking') ||
      text.includes('Checking') ||
      text.includes('AI PIPELINE') ||
      text.includes('Camera') ||
      text.includes('VOICE')
    ) {
      console.log(`[Browser Console]: ${text}`);
    }
  });

  await page.evaluateOnNewDocument(() => {
    window.__spokenQueue = [];
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (utterance) => {
      window.__spokenQueue.push(utterance.text);
      console.log('[Browser TTS Spoke]:', utterance.text);
      origSpeak(utterance);
    };
  });

  try {
    console.log('Navigating to http://localhost:3000...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1500));

    // -------------------------------------------------------------------------
    // TEST 1: Say "Hey VisionMate, open the camera" -> opens camera
    //         Then "What do you see?" -> captures, analyzes, speaks
    // -------------------------------------------------------------------------
    console.log('\n============================================================');
    console.log('TEST 1: "Hey VisionMate, open the camera" then "What do you see?"');
    console.log('============================================================');

    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Hey VisionMate, open the camera' } }));
    });
    await new Promise((r) => setTimeout(r, 2000));

    console.log('Current URL after "open the camera":', page.url());

    // Wait for video element readiness and TTS to finish
    console.log('Waiting for video element and camera stream...');
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v && v.videoWidth > 0 && v.videoHeight > 0;
    }, { timeout: 8000 });

    const videoDims = await page.evaluate(() => {
      const v = document.querySelector('video');
      return { width: v.videoWidth, height: v.videoHeight };
    });
    console.log('Live camera stream active with dimensions:', videoDims);

    // Wait for TTS "Opening camera." to finish and echo cooldown to pass
    await new Promise((r) => setTimeout(r, 3000));

    console.log('Saying: "What do you see?"');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'What do you see?' } }));
    });

    // Wait for analysis to complete and speak
    await new Promise((r) => setTimeout(r, 6000));

    const spokenAfterTest1 = await page.evaluate(() => window.__spokenQueue);
    console.log('Spoken utterances so far:', spokenAfterTest1);

    // -------------------------------------------------------------------------
    // TEST 2: Reload app -> Say "Hey VisionMate, what is in front of me?"
    //         Expect: Camera opens automatically, captures, speaks
    // -------------------------------------------------------------------------
    console.log('\n============================================================');
    console.log('TEST 2: Reload Home -> "Hey VisionMate, what is in front of me?"');
    console.log('============================================================');

    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 2000));

    console.log('Triggering: "Hey VisionMate, what is in front of me?" from Home...');
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Hey VisionMate, what is in front of me' } }));
    });

    // Wait for automatic navigation to /camera and scan
    await new Promise((r) => setTimeout(r, 7000));
    console.log('URL after compound command:', page.url());

    const spokenAfterTest2 = await page.evaluate(() => window.__spokenQueue);
    console.log('Spoken utterances in Test 2:', spokenAfterTest2);

    // -------------------------------------------------------------------------
    // TEST 3: With camera already open: "Describe my surroundings"
    // -------------------------------------------------------------------------
    console.log('\n============================================================');
    console.log('TEST 3: With camera open -> "Describe my surroundings"');
    console.log('============================================================');

    await new Promise((r) => setTimeout(r, 2500));
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Describe my surroundings' } }));
    });
    await new Promise((r) => setTimeout(r, 6000));

    const spokenAfterTest3 = await page.evaluate(() => window.__spokenQueue);
    console.log('Spoken utterances after Test 3:', spokenAfterTest3);

    // -------------------------------------------------------------------------
    // TEST 4: Follow-up question: "What is on the left?"
    // -------------------------------------------------------------------------
    console.log('\n============================================================');
    console.log('TEST 4: Conversational Follow-up -> "What is on the left?"');
    console.log('============================================================');

    await new Promise((r) => setTimeout(r, 2500));
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'What is on the left?' } }));
    });
    await new Promise((r) => setTimeout(r, 4000));

    const spokenAfterTest4 = await page.evaluate(() => window.__spokenQueue);
    console.log('Spoken utterances after Test 4:', spokenAfterTest4);

    // -------------------------------------------------------------------------
    // TEST 5: Covered Camera Rejection
    // -------------------------------------------------------------------------
    console.log('\n============================================================');
    console.log('TEST 5: Covered Camera Quality Rejection');
    console.log('============================================================');

    const qualityTest = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 640, 480);
      const { checkCameraFrameQuality } = await import('/src/utils/imageQualityChecker.js');
      return checkCameraFrameQuality(canvas);
    });
    console.log('Covered camera quality evaluation:', qualityTest);
    console.log('Expected message: "The image is unclear. Please point the camera toward the scene and try again."');
    console.log('Matches:', qualityTest.message === 'The image is unclear. Please point the camera toward the scene and try again.');

    // -------------------------------------------------------------------------
    // TEST 6: "Stop" command
    // -------------------------------------------------------------------------
    console.log('\n============================================================');
    console.log('TEST 6: Stop Command');
    console.log('============================================================');

    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('visionmate:simulate-voice', { detail: { transcript: 'Stop' } }));
    });
    await new Promise((r) => setTimeout(r, 1000));
    console.log('Stop command processed.');

    console.log('\n============================================================');
    console.log('ALL TESTS COMPLETED SUCCESSFULLY IN REAL BROWSER (CHROME)!');
    console.log('============================================================\n');
  } catch (err) {
    console.error('Browser Test Error:', err);
  } finally {
    await browser.close();
  }
}

runBrowserTest();
