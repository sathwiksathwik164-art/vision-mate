// State Management
const state = {
  currentTab: 'home',
  cameraStream: null,
  cameraMode: 'UNIFIED_COMPANION',
  isSpeaking: false,
  isListening: false,
  caregiver: {
    name: 'Caregiver',
    phone: '',
    email: '',
  },
  location: null,
  placeName: 'Detecting...',
};

// Initialize app on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  initSettings();
  initTabs();
  initHomeAssistant();
  initCamera();
  initVoiceAssistant();
  initMemory();
  initEmergency();
  initOCR();
  loadMemories();
});

// Text-to-Speech (TTS)
function speak(text, priority = 'polite') {
  if (!text) return;
  if (!window.speechSynthesis) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.0;
  utterance.pitch = 1.0;

  window.speechSynthesis.speak(utterance);
}

// Tab Switching
function initTabs() {
  const tabBtns = document.querySelectorAll('[data-tab-target]');
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const target = btn.getAttribute('data-tab-target');
      switchTab(target);
    });
  });
}

function switchTab(tabId) {
  state.currentTab = tabId;

  document.querySelectorAll('.tab-content').forEach((el) => {
    el.classList.remove('active');
  });

  const activeContent = document.getElementById(`tab-${tabId}`);
  if (activeContent) activeContent.classList.add('active');

  document.querySelectorAll('[data-tab-target]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-tab-target') === tabId);
  });

  if (tabId === 'camera') {
    startCameraStream();
    speak('Camera view active. Tap capture to analyze your view.');
  } else if (tabId === 'voice') {
    speak('Voice assistant ready. What can I help you with today? Tap the microphone to talk.');
  } else if (tabId === 'emergency') {
    speak('Emergency assistance screen. Tap SOS for immediate help.', 'assertive');
  } else if (tabId === 'memory') {
    loadMemories();
  }
}

// Home Tab AI Assistant Greeting
function initHomeAssistant() {
  const greetingText = "Hello! I am VisionMate AI. What can I help you with today?";

  // Speak greeting when website starts
  setTimeout(() => {
    speak(greetingText);
  }, 600);

  const speakGreetingBtn = document.getElementById('btn-home-speak-greeting');
  if (speakGreetingBtn) {
    speakGreetingBtn.addEventListener('click', () => speak(greetingText));
  }

  const inputEl = document.getElementById('home-assistant-input');
  const sendBtn = document.getElementById('btn-home-assistant-send');
  const micBtn = document.getElementById('btn-home-assistant-mic');
  const respBox = document.getElementById('home-assistant-response-box');
  const replyEl = document.getElementById('home-assistant-reply-text');
  const replayBtn = document.getElementById('btn-home-replay-audio');

  let lastAssistantReply = '';

  const askAssistant = async (query) => {
    if (!query || !query.trim()) return;
    const cleanQuery = query.trim();
    if (inputEl) inputEl.value = '';

    if (respBox && replyEl) {
      respBox.style.display = 'block';
      replyEl.innerText = 'Thinking with VisionMate AI...';
    }
    speak('Thinking...');

    // Fast local navigation handling
    const lower = cleanQuery.toLowerCase();
    if (lower.includes('camera') || lower.includes('look') || lower.includes('see') || lower.includes('surrounding')) {
      if (replyEl) replyEl.innerText = 'Opening Camera Vision to describe surroundings...';
      speak('Opening Camera Vision to describe surroundings.');
      setTimeout(() => switchTab('camera'), 1000);
      return;
    }
    if (lower.includes('ocr') || lower.includes('read') || lower.includes('document') || lower.includes('letter')) {
      if (replyEl) replyEl.innerText = 'Opening Document OCR Reader...';
      speak('Opening Document OCR Reader.');
      setTimeout(() => switchTab('ocr'), 1000);
      return;
    }
    if (lower.includes('sos') || lower.includes('emergency') || lower.includes('help me')) {
      if (replyEl) replyEl.innerText = 'Opening Emergency SOS Beacon...';
      speak('Opening Emergency SOS Beacon.', 'assertive');
      setTimeout(() => switchTab('emergency'), 800);
      return;
    }
    if (lower.includes('memory') || lower.includes('keys') || lower.includes('find') || lower.includes('where is')) {
      if (replyEl) replyEl.innerText = 'Searching Smart Memory for your items...';
      speak('Searching Smart Memory.');
      setTimeout(() => switchTab('memory'), 1000);
      return;
    }

    try {
      const resp = await fetch('/v1/ai/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'VOICE', transcript: cleanQuery }),
      });
      const data = await resp.json();
      const reply = data.spokenResponse || data.summary || "I can help you scan surroundings with your camera, read printed documents with OCR, or find items in memory. What would you like to do?";
      lastAssistantReply = reply;
      if (replyEl) replyEl.innerText = reply;
      speak(reply);
    } catch (e) {
      const fallback = "I can help you describe surroundings, read text, or alert caregivers. What can I do for you?";
      lastAssistantReply = fallback;
      if (replyEl) replyEl.innerText = fallback;
      speak(fallback);
    }
  };

  if (sendBtn) {
    sendBtn.addEventListener('click', () => {
      if (inputEl) askAssistant(inputEl.value);
    });
  }

  if (inputEl) {
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        askAssistant(inputEl.value);
      }
    });
  }

  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      if (lastAssistantReply) speak(lastAssistantReply);
    });
  }

  document.querySelectorAll('.home-quick-prompt').forEach((chip) => {
    chip.addEventListener('click', () => {
      const prompt = chip.getAttribute('data-prompt');
      askAssistant(prompt);
    });
  });

  if (micBtn) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.lang = 'en-US';

      rec.onresult = (e) => {
        micBtn.classList.remove('listening');
        const query = e.results[0][0].transcript;
        askAssistant(query);
      };
      rec.onerror = () => micBtn.classList.remove('listening');
      rec.onend = () => micBtn.classList.remove('listening');

      micBtn.addEventListener('click', () => {
        micBtn.classList.add('listening');
        speak('Listening...');
        rec.start();
      });
    }
  }
}

// Camera Management
async function initCamera() {
  const startBtn = document.getElementById('btn-capture');
  const video = document.getElementById('camera-video');
  const canvas = document.getElementById('camera-canvas');

  document.querySelectorAll('.mode-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.mode-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.cameraMode = chip.getAttribute('data-mode');
      speak(`Switched to ${chip.innerText} mode.`);
    });
  });

  startBtn.addEventListener('click', async () => {
    if (!video.videoWidth) {
      alert('Camera stream not ready yet.');
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const base64Image = canvas.toDataURL('image/jpeg', 0.8);
    const resultBox = document.getElementById('camera-result');
    const spokenEl = document.getElementById('camera-spoken-text');
    const tagsEl = document.getElementById('camera-tags');

    resultBox.style.display = 'block';
    spokenEl.innerText = 'Analyzing scene with VisionMate AI...';
    tagsEl.innerHTML = '';
    speak('Analyzing view...');

    try {
      const resp = await fetch('/v1/ai/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: state.cameraMode === 'OCR_MODE' ? 'OCR' : 'CAMERA',
          image: base64Image,
        }),
      });

      const data = await resp.json();
      if (data.success) {
        spokenEl.innerText = data.spokenResponse || data.scene || 'Analysis complete.';
        speak(data.spokenResponse || data.scene);

        // Hazards banner
        if (data.hazards && data.hazards.length > 0) {
          resultBox.classList.add('hazard-alert');
        } else {
          resultBox.classList.remove('hazard-alert');
        }

        // Object tags
        if (data.objects) {
          tagsEl.innerHTML = data.objects.map((obj) => `<span class="tag">${obj}</span>`).join('');
        }

        // Auto-save to Smart Memory
        await fetch('/v1/memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: data.intent === 'hazard' ? 'Hazard Alert' : 'Camera Scan',
            summary: data.spokenResponse || data.scene,
            text: data.text || '',
            type: data.intent || 'Scene',
            detectedObjects: data.objects || [],
            safetyAlerts: data.hazards || [],
            thumbnail: base64Image,
          }),
        });
      } else {
        spokenEl.innerText = data.error || 'Failed to analyze view.';
        speak('Sorry, failed to analyze view.');
      }
    } catch (err) {
      spokenEl.innerText = 'Error connecting to Python backend.';
      speak('Error connecting to backend.');
    }
  });
}

async function startCameraStream() {
  const video = document.getElementById('camera-video');
  if (state.cameraStream) return;

  try {
    state.cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    video.srcObject = state.cameraStream;
  } catch (err) {
    console.error('Camera access error:', err);
  }
}

// Voice Assistant
function initVoiceAssistant() {
  const micBtn = document.getElementById('voice-mic-btn');
  const transcriptEl = document.getElementById('voice-transcript');
  const responseEl = document.getElementById('voice-response');

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    transcriptEl.innerText = 'Web Speech API is not supported in this browser. Use text input.';
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.lang = 'en-US';

  micBtn.addEventListener('click', () => {
    if (state.isListening) {
      recognition.stop();
      state.isListening = false;
      micBtn.classList.remove('listening');
    } else {
      recognition.start();
      state.isListening = true;
      micBtn.classList.add('listening');
      transcriptEl.innerText = 'Listening...';
      speak('Listening...');
    }
  });

  recognition.onresult = async (event) => {
    state.isListening = false;
    micBtn.classList.remove('listening');
    const query = event.results[0][0].transcript;
    transcriptEl.innerText = `You: "${query}"`;

    responseEl.innerText = 'Thinking...';

    try {
      const resp = await fetch('/v1/ai/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'VOICE',
          transcript: query,
        }),
      });

      const data = await resp.json();
      const reply = data.spokenResponse || data.summary || 'I heard your request.';
      responseEl.innerText = reply;
      speak(reply);
    } catch (err) {
      responseEl.innerText = 'Error connecting to Python server.';
      speak('Error connecting to server.');
    }
  };

  recognition.onerror = () => {
    state.isListening = false;
    micBtn.classList.remove('listening');
  };
}

// Smart Memory
async function loadMemories(search = '') {
  const container = document.getElementById('memory-list-container');
  container.innerHTML = '<p class="text-muted">Loading memories...</p>';

  try {
    const url = search ? `/v1/memory?search=${encodeURIComponent(search)}` : '/v1/memory';
    const resp = await fetch(url);
    const memories = await resp.json();

    if (!memories.length) {
      container.innerHTML = '<p class="text-muted">No memories saved yet. Analyze images or documents to populate memory.</p>';
      return;
    }

    container.innerHTML = memories.map((m) => `
      <div class="glass memory-item">
        <div style="flex: 1;">
          <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.25rem;">
            <span class="tag" style="background: var(--primary);">${m.type || 'Scene'}</span>
            <strong>${m.name || 'Memory'}</strong>
            <small style="color: var(--text-muted);">${m.dateFormatted || ''}</small>
          </div>
          <p style="font-size: 0.95rem; margin-bottom: 0.5rem;">${m.summary || m.extractedText || ''}</p>
          ${m.detectedObjects && m.detectedObjects.length ? `
            <div class="tags-row">
              ${m.detectedObjects.map((o) => `<span class="tag">${o}</span>`).join('')}
            </div>
          ` : ''}
        </div>
        <button class="btn btn-outline" onclick="deleteMemoryItem('${m.id}')" style="padding: 0.4rem 0.8rem; font-size: 0.85rem;">Delete</button>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = '<p class="text-muted">Error loading memories from Python backend.</p>';
  }
}

function initMemory() {
  const searchInput = document.getElementById('memory-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      loadMemories(e.target.value);
    });
  }
}

window.deleteMemoryItem = async (id) => {
  await fetch(`/v1/memory/${id}`, { method: 'DELETE' });
  loadMemories();
};

// Emergency SOS
function initEmergency() {
  const sosBtn = document.getElementById('btn-sos');
  const locEl = document.getElementById('sos-location-text');
  const callBtn = document.getElementById('btn-call-caregiver');
  const emailBtn = document.getElementById('btn-email-caregiver');

  // Request location
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(async (pos) => {
      state.location = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      try {
        const res = await fetch(`/v1/location/reverse-geocode?lat=${state.location.lat}&lon=${state.location.lon}`);
        const data = await res.json();
        state.placeName = data.address || `${state.location.lat.toFixed(4)}, ${state.location.lon.toFixed(4)}`;
        locEl.innerText = state.placeName;
      } catch (e) {
        locEl.innerText = `${state.location.lat.toFixed(4)}, ${state.location.lon.toFixed(4)}`;
      }
    });
  }

  sosBtn.addEventListener('click', () => {
    speak(`Emergency SOS activated at ${state.placeName}. Call or email caregiver buttons are ready.`, 'assertive');
    alert(`EMERGENCY SOS ACTIVATED!\nLocation: ${state.placeName}`);
  });

  callBtn.addEventListener('click', () => {
    if (state.caregiver.phone) {
      window.location.href = `tel:${state.caregiver.phone}`;
    } else {
      speak('Caregiver phone number is not configured in Settings.');
      switchTab('settings');
    }
  });

  emailBtn.addEventListener('click', () => {
    if (state.caregiver.email) {
      const subject = encodeURIComponent('EMERGENCY SOS - VisionMate Alert');
      const body = encodeURIComponent(`Emergency Assistance Needed!\nLocation: ${state.placeName}\nTime: ${new Date().toLocaleString()}`);
      window.location.href = `mailto:${state.caregiver.email}?subject=${subject}&body=${body}`;
    } else {
      speak('Caregiver email is not configured in Settings.');
      switchTab('settings');
    }
  });
}

// Document OCR
function initOCR() {
  const fileInput = document.getElementById('ocr-file-input');
  const ocrText = document.getElementById('ocr-extracted-text');
  const readBtn = document.getElementById('btn-ocr-read');

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async () => {
        ocrText.innerText = 'Extracting and reading text with Gemini OCR...';
        speak('Extracting text from document...');

        const resp = await fetch('/v1/ai/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'OCR',
            image: reader.result,
          }),
        });

        const data = await resp.json();
        ocrText.innerText = data.text || data.spokenResponse || 'No text detected in document.';
        speak(data.spokenResponse || data.text || 'Document read complete.');
      };
      reader.readAsDataURL(file);
    });
  }

  if (readBtn) {
    readBtn.addEventListener('click', () => {
      speak(ocrText.innerText);
    });
  }
}

// Settings & Accessibility
function initSettings() {
  const contrastToggle = document.getElementById('setting-contrast');
  const largeTextToggle = document.getElementById('setting-large-text');
  const saveBtn = document.getElementById('btn-save-settings');

  const cName = document.getElementById('input-caregiver-name');
  const cPhone = document.getElementById('input-caregiver-phone');
  const cEmail = document.getElementById('input-caregiver-email');

  // Load saved settings
  const saved = localStorage.getItem('visionmate_py_settings');
  if (saved) {
    const parsed = JSON.parse(saved);
    if (parsed.highContrast) {
      contrastToggle.checked = true;
      document.body.classList.add('high-contrast');
    }
    if (parsed.largeText) {
      largeTextToggle.checked = true;
      document.body.classList.add('large-text');
    }
    if (parsed.caregiver) {
      state.caregiver = parsed.caregiver;
      if (cName) cName.value = parsed.caregiver.name || '';
      if (cPhone) cPhone.value = parsed.caregiver.phone || '';
      if (cEmail) cEmail.value = parsed.caregiver.email || '';
    }
  }

  contrastToggle.addEventListener('change', (e) => {
    document.body.classList.toggle('high-contrast', e.target.checked);
    saveSettingsState();
  });

  largeTextToggle.addEventListener('change', (e) => {
    document.body.classList.toggle('large-text', e.target.checked);
    saveSettingsState();
  });

  saveBtn.addEventListener('click', () => {
    state.caregiver.name = cName.value;
    state.caregiver.phone = cPhone.value;
    state.caregiver.email = cEmail.value;
    saveSettingsState();
    speak('Settings saved successfully.');
    alert('Settings saved!');
  });
}

function saveSettingsState() {
  const contrastToggle = document.getElementById('setting-contrast');
  const largeTextToggle = document.getElementById('setting-large-text');

  localStorage.setItem('visionmate_py_settings', JSON.stringify({
    highContrast: contrastToggle.checked,
    largeText: largeTextToggle.checked,
    caregiver: state.caregiver,
  }));
}
