// microphone -> 8 kHz mu-law, 20 ms at a time
const enc = s => {
  const sign = s < 0 ? 0x80 : 0;
  s = Math.min(32635, Math.abs(s)) + 0x84;
  let e = 7;
  for (let m = 0x4000; !(s & m) && e > 0; m >>= 1) e--;
  return ~(sign | (e << 4) | ((s >> (e + 3)) & 0x0f)) & 0xff;
};
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 8000;
    this.at = 0; this.sum = 0; this.n = 0; this.out = [];
  }
  process([[ch]]) {
    for (const s of ch || []) {
      this.sum += s; this.n++;
      if (++this.at >= this.step) {
        this.at -= this.step;
        this.out.push(enc(Math.round(Math.max(-1, Math.min(1, this.sum / this.n)) * 32767)));
        this.sum = this.n = 0;
        if (this.out.length === 160) this.port.postMessage(new Uint8Array(this.out.splice(0)));
      }
    }
    return true;
  }
});
