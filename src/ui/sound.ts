/** All sound is made here, with no audio files, and only after someone asks for it. */
let ctx: AudioContext | undefined
let on = false
export const soundOn = () => on
export function setSound(v: boolean) { on = v; if (v) { audio(); drop(1.2) } }
export function audio() { ctx ??= new AudioContext(); void ctx.resume(); return ctx }

/** A drop landing in liquid: a short sine whose pitch flicks upward. */
export function drop(pitch = 1, gain = 0.09) {
  if (!on) return
  const c = audio(), t = c.currentTime, o = c.createOscillator(), g = c.createGain()
  o.frequency.setValueAtTime(260 * pitch, t)
  o.frequency.exponentialRampToValueAtTime(820 * pitch, t + 0.07)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
  o.connect(g).connect(c.destination)
  o.start(t); o.stop(t + 0.18)
}
export function haptic(ms = 12) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(ms)
}

/** The record on the turntable: a slow four-chord loop, written for this page. */
export class Record {
  level = 0
  playing = false
  private timer = 0
  private bus?: GainNode
  private an?: AnalyserNode
  private step = 0
  private next = 0
  private data = new Uint8Array(64)
  constructor(public tune = 0) {}
  play() {
    const c = audio()
    this.bus = c.createGain(); this.bus.gain.value = 0.32
    this.an = c.createAnalyser(); this.an.fftSize = 128
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600
    this.bus.connect(lp).connect(this.an).connect(c.destination)
    this.playing = true; this.step = 0; this.next = c.currentTime + 0.06
    this.timer = window.setInterval(() => this.fill(), 60)
  }
  stop() {
    this.playing = false
    clearInterval(this.timer)
    if (this.bus && ctx) this.bus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25)
  }
  read() {
    if (!this.playing || !this.an) return (this.level *= 0.94)
    this.an.getByteFrequencyData(this.data)
    let s = 0
    for (let i = 0; i < 12; i++) s += this.data[i]
    return (this.level = this.level * 0.7 + (s / 12 / 255) * 0.3)
  }
  private note(f: number, t: number, d: number, v: number, type: OscillatorType) {
    const c = ctx!, o = c.createOscillator(), g = c.createGain()
    o.type = type; o.frequency.value = f
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(v, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0008, t + d)
    o.connect(g).connect(this.bus!); o.start(t); o.stop(t + d + 0.02)
  }
  private fill() {
    const c = ctx!, beat = 60 / [84, 92, 76][this.tune] / 2
    const chords = [[[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -4, 0, 5], [-2, 2, 5, 8]], [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]], [[0, 5, 7, 12], [-2, 3, 5, 10], [-5, 0, 3, 7], [-7, -2, 2, 5]]][this.tune]
    const root = [196, 220, 174.6][this.tune]
    const hz = (n: number) => root * 2 ** (n / 12)
    while (this.next < c.currentTime + 0.2) {
      const s = this.step % 32, ch = chords[Math.floor(s / 8)]
      if (s % 8 === 0) ch.forEach((n) => this.note(hz(n), this.next, beat * 7, 0.11, 'triangle'))
      if (s % 8 === 0 || s % 8 === 5) this.note(hz(ch[0] - 24), this.next, beat * 2.4, 0.4, 'sine')
      if (s % 4 === 0) this.note(54, this.next, 0.16, 0.5, 'sine')
      if ((s * 5) % 8 < 4 && s % 2 === 1) this.note(hz(ch[(s * 3) % 4] + 12), this.next, beat * 1.6, 0.09, 'triangle')
      this.next += beat; this.step++
    }
  }
}
