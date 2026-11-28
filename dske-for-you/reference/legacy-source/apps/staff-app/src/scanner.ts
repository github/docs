// Camera QR scanner (getUserMedia + jsQR). Resolves with the first decoded text, or rejects when the camera is unavailable/denied.
import jsQR from 'jsqr';
export interface Scanner { stop(): void; }
export async function startScanner(video: HTMLVideoElement, onCode: (text: string) => void, onError: (msg: string) => void): Promise<Scanner> {
  let stream: MediaStream | null = null; let alive = true; let timer = 0;
  const stop = () => { alive = false; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    video.srcObject = stream; video.setAttribute('playsinline', 'true'); await video.play();
  } catch (e) { stop(); onError((e as Error).name === 'NotAllowedError' ? 'denied' : 'unavailable'); return { stop }; }
  const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
  timer = window.setInterval(() => {
    if (!alive || !ctx || video.videoWidth === 0) return;
    const w = Math.min(video.videoWidth, 640), h = Math.round((video.videoHeight / video.videoWidth) * w); canvas.width = w; canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h); const img = ctx.getImageData(0, 0, w, h); const r = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
    if (r?.data) { stop(); onCode(r.data); }
  }, 250);
  return { stop };
}
