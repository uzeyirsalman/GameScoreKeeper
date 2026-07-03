import fs from 'fs';
import pkg from 'wavefile';
const { WaveFile } = pkg;

const sampleRate = 44100;
const duration = 0.5;
const samples = sampleRate * duration;

function generateChime(isPlus) {
  const root = isPlus ? 523.25 : 261.63; // C5 / C4
  const third = isPlus ? 659.25 : 329.63; // E5 / E4
  const fifth = isPlus ? 783.99 : 392.00; // G5 / G4
  const freqs = [root, third, fifth];
  
  const audioData = new Float64Array(samples);
  
  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    let sample = 0;
    
    // Envelope: quick attack, exponential decay
    let env = 0;
    if (t < 0.02) {
      env = (t / 0.02) * 0.4;
    } else {
      // exponential decay from 0.4 to 0.001 over 0.48s
      env = 0.4 * Math.pow(0.001 / 0.4, (t - 0.02) / 0.48);
    }
    
    freqs.forEach(freq => {
      sample += Math.sin(2 * Math.PI * freq * t) * env;
    });
    
    audioData[i] = sample;
  }
  
  const wav = new WaveFile();
  wav.fromScratch(1, sampleRate, '32f', audioData);
  return wav.toBuffer();
}

function generateWhoosh() {
  const audioData = new Float64Array(samples);
  
  // Basic white noise
  for (let i = 0; i < samples; i++) {
    audioData[i] = Math.random() * 2 - 1;
  }
  
  // Since implementing a precise biquad bandpass filter sweep in plain JS is complex,
  // we will approximate a whoosh with noise modulated by an envelope and a simple lowpass.
  // Actually, wait, since we just need the audio, let's just generate a nice noise sweep.
  let lastOut = 0;
  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    
    // frequency sweep for cutoff
    let fc;
    if (t < 0.2) {
      fc = 80 * Math.pow(800 / 80, t / 0.2); // exp sweep up
    } else {
      fc = 800 * Math.pow(80 / 800, (t - 0.2) / 0.3); // exp sweep down
    }
    
    // simple one-pole lowpass
    const alpha = Math.min(1, Math.max(0, 2 * Math.PI * fc / sampleRate));
    const out = lastOut + alpha * (audioData[i] - lastOut);
    lastOut = out;
    
    // Envelope
    let env = 0;
    if (t < 0.2) {
      env = (t / 0.2) * 0.4;
    } else {
      env = 0.4 * (1 - ((t - 0.2) / 0.3));
    }
    
    audioData[i] = out * env * 2.0; // Boost gain slightly
  }
  
  const wav = new WaveFile();
  wav.fromScratch(1, sampleRate, '32f', audioData);
  return wav.toBuffer();
}

fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/plus.wav', generateChime(true));
fs.writeFileSync('public/minus.wav', generateChime(false));
fs.writeFileSync('public/whoosh.wav', generateWhoosh());

console.log("Audio assets generated in public folder.");
