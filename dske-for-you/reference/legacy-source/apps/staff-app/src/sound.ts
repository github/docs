// Order alert for a noisy kitchen: a clear three-note chime (not a single quiet beep) that staff can mute; the choice is remembered per device.
const KEY = 'alert-sound';
export function soundOn(win: Window = window): boolean {
  try { return win.localStorage.getItem(KEY) !== 'off'; } catch { return true; }   // storage blocked -> keep the safe default: audible
}
export function setSound(on: boolean, win: Window = window): void {
  try { win.localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: choice not remembered */ }
}
/** Plays the chime; returns false when muted or when the browser has no audio. */
export function playChime(win: Window = window): boolean {
  if (!soundOn(win)) return false;
  try {
    const A = (win as any).AudioContext || (win as any).webkitAudioContext;
    const c = new A();
    const t0 = c.currentTime;
    [[660, 0], [880, 0.22], [1175, 0.44]].forEach(([hz, at]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = hz;
      o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(0.5, t0 + at + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.4);
      o.start(t0 + at); o.stop(t0 + at + 0.42);
    });
    setTimeout(() => c.close?.(), 1500);
    return true;
  } catch { return false; }
}
