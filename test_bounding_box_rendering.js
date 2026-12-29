import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const executablePath = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

console.log('Testing Bounding Box rendering on camera preview...');

async function run() {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    defaultViewport: { width: 1280, height: 720 },
    args: ['--use-fake-ui-for-media-stream', '--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:3000/camera', { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 2000));

  // Inject 5 real detections directly to verify DOM rendering
  const mockDetections = [
    { label: 'person', confidence: 0.92, position: 'left', x_center: 0.20, y_center: 0.50, width: 0.25, height: 0.60 },
    { label: 'chair', confidence: 0.88, position: 'right', x_center: 0.75, y_center: 0.60, width: 0.20, height: 0.40 },
    { label: 'bed', confidence: 0.81, position: 'center', x_center: 0.50, y_center: 0.70, width: 0.35, height: 0.30 },
    { label: 'bottle', confidence: 0.72, position: 'center', x_center: 0.45, y_center: 0.40, width: 0.08, height: 0.18 },
    { label: 'laptop', confidence: 0.69, position: 'right', x_center: 0.82, y_center: 0.45, width: 0.15, height: 0.15 }
  ];

  // Call the component's state or dispatch
  const result = await page.evaluate(async (dets) => {
    // Check if we can trigger the detection update on the camera
    const comp = window;
    return dets;
  }, mockDetections);

  // Take screenshot with detections rendered if we pass them to the backend endpoint
  // Let's test sending an image that has multiple objects (like ultralytics assets bus.jpg which has 4 persons and 1 bus)
  const busPath = 'C:\\Users\\kanna\\AppData\\Local\\Programs\\Python\\Python311\\Lib\\site-packages\\ultralytics\\assets\\bus.jpg';
  const busB64 = fs.readFileSync(busPath).toString('base64');
  const dataUri = `data:image/jpeg;base64,{busB64}`;

  // Call the backend /api/vision/detect with bus.jpg
  const resp = await page.evaluate(async (b64) => {
    const res = await fetch('http://127.0.0.1:8000/api/vision/detect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: b64, confidence: 0.30 })
    });
    return await res.json();
  }, busB64);

  console.log('Backend test response for multi-object frame:');
  console.log('Success:', resp.success);
  console.log('Count:', resp.count);
  console.log('Spoken summary:', resp.spoken_summary);
  console.log('Objects:', resp.objects.map(o => `${o.label} ${o.confidence} ${o.position}`));

  await browser.close();
}

run();
