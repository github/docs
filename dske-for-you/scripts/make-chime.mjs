// Generates assets/sounds/chime.wav: a soft three-note chime (E5–G5–C6) for new kitchen orders.
// Run: node scripts/make-chime.mjs   (deterministic output, no dependencies)
import fs from "node:fs";
import path from "node:path";

const rate = 22050;
const notes = [659.25, 783.99, 1046.5];
const noteSec = 0.16;
const tailSec = 0.35;
const total = Math.round(rate * (noteSec * notes.length + tailSec));
const samples = new Int16Array(total);
notes.forEach((freq, i) => {
  const start = Math.round(i * noteSec * rate);
  const len = Math.round((noteSec + tailSec) * rate);
  for (let n = 0; n < len && start + n < total; n++) {
    const t = n / rate;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * 7); // quick attack, bell-like decay
    const v = (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(4 * Math.PI * freq * t)) * env * 0.32;
    samples[start + n] = Math.max(-32767, Math.min(32767, samples[start + n] + v * 32767));
  }
});
const data = Buffer.from(samples.buffer);
const header = Buffer.alloc(44);
header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write("data", 36); header.writeUInt32LE(data.length, 40);
const out = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "assets", "sounds", "chime.wav");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([header, data]));
console.log(`wrote ${out} (${(44 + data.length) / 1000} kB)`);
