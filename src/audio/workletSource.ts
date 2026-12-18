/**
 * AudioWorkletProcessor ソースコード (Blob URL で読み込み、GitHub Pages サブパス非依存)。
 * ステレオインターリーブ Float32Array をリングバッファで受け取り再生する。
 */
export const MzAudioWorkletSource = String.raw`
class Mz1500PlaybackProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ringCapacity = 32768; // 16384 ステレオペア (約 0.34 秒 @48kHz)
    this.ring = new Float32Array(this.ringCapacity);
    this.readPos = 0;
    this.writePos = 0;
    this.availableSamples = 0;
    this.fadeFrames = 64;
    this.fade = this.fadeFrames;
    this.tailLeft = 0;
    this.tailRight = 0;
    this.port.onmessage = (event) => this.handleMessage(event.data);
  }

  handleMessage(data) {
    if (data instanceof Float32Array) {
      this.enqueue(data);
    } else if (data && data.type === 'clear') {
      this.readPos = 0;
      this.writePos = 0;
      this.availableSamples = 0;
      this.tailLeft = 0;
      this.tailRight = 0;
      this.fade = this.fadeFrames;
    }
  }

  enqueue(chunk) {
    // 遅延肥大化を防ぐため、既定上限 (約 120ms ≒ 11520 floats) を超える場合は古い分を切り詰める
    const maxQueued = 16384;
    if (this.availableSamples + chunk.length > maxQueued) {
      const overflow = this.availableSamples + chunk.length - maxQueued;
      const dropSamples = Math.min(this.availableSamples, (overflow + 1) & ~1);
      this.readPos = (this.readPos + dropSamples) % this.ringCapacity;
      this.availableSamples -= dropSamples;
    }

    const limit = Math.min(chunk.length, this.ringCapacity - this.availableSamples);
    for (let i = 0; i < limit; i++) {
      this.ring[this.writePos] = chunk[i];
      this.writePos = (this.writePos + 1) % this.ringCapacity;
    }
    this.availableSamples += limit;
  }

  process(_inputs, outputs) {
    const left = outputs[0][0];
    const right = outputs[0][1];
    for (let i = 0; i < left.length; i++) {
      if (this.availableSamples >= 2) {
        const gain = this.fade / this.fadeFrames;
        if (this.fade < this.fadeFrames) {
          this.fade++;
        }
        this.tailLeft = this.ring[this.readPos] * gain;
        this.tailRight = this.ring[this.readPos + 1] * gain;
        left[i] = this.tailLeft;
        right[i] = this.tailRight;
        this.readPos = (this.readPos + 2) % this.ringCapacity;
        this.availableSamples -= 2;
      } else if (this.fade > 0) {
        this.fade--;
        this.tailLeft *= this.fade / this.fadeFrames;
        this.tailRight *= this.fade / this.fadeFrames;
        left[i] = this.tailLeft;
        right[i] = this.tailRight;
      } else {
        left[i] = 0;
        right[i] = 0;
      }
    }
    return true;
  }
}

registerProcessor('mz1500-playback', Mz1500PlaybackProcessor);
`;
