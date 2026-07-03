let audioCtx = null;
let plusBuffer = null;
let minusBuffer = null;
let whooshBuffer = null;
let isInitializing = false;

export async function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  
  if (isInitializing) return;
  isInitializing = true;
  
  // Preload buffers if not loaded
  if (!plusBuffer) plusBuffer = await loadBuffer('/plus.wav');
  if (!minusBuffer) minusBuffer = await loadBuffer('/minus.wav');
  if (!whooshBuffer) whooshBuffer = await loadBuffer('/whoosh.wav');
  
  isInitializing = false;
}

async function loadBuffer(url) {
  if (!audioCtx) return null;
  try {
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();
    return await audioCtx.decodeAudioData(arrayBuffer);
  } catch (e) {
    console.error("Failed to load audio", url, e);
    return null;
  }
}

function playBuffer(buffer) {
  if (!audioCtx || !buffer) return;
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.connect(audioCtx.destination);
  source.start(0);
}

export function playChime(isPlus) {
  if (!audioCtx) initAudio();
  
  if (isPlus && plusBuffer) {
    playBuffer(plusBuffer);
  } else if (!isPlus && minusBuffer) {
    playBuffer(minusBuffer);
  }
}

export function playWhoosh() {
  if (!audioCtx) initAudio();
  
  if (whooshBuffer) {
    playBuffer(whooshBuffer);
  }
}
