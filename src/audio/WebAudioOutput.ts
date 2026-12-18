import { MzAudioWorkletSource } from './workletSource';

const WorkletName = 'mz1500-playback';
const ScriptBufferSize = 2048;

type AudioContextCtor = new (options?: AudioContextOptions) => AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  const scope = globalThis as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

export type AudioOutputState = 'locked' | 'running' | 'muted' | 'unsupported';

/**
 * Web Audio API (AudioWorklet + ScriptProcessor フォールバック) 出力ドライバ。
 * iOS Safari / Android Chrome のオートプレイ制限に対応し、ユーザー操作でアンロックする。
 */
export class WebAudioOutput {
  private context: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private initPromise: Promise<void> | null = null;
  private mutedValue = false;

  // ScriptProcessor フォールバック用リングバッファ
  private readonly fallbackRing = new Float32Array(32768);
  private fallbackReadPos = 0;
  private fallbackWritePos = 0;
  private fallbackAvailable = 0;

  onSampleRateReady: ((sampleRateHz: number) => void) | null = null;
  onStateChange: ((state: AudioOutputState) => void) | null = null;

  get sampleRate(): number {
    return this.context?.sampleRate ?? 48000;
  }

  get muted(): boolean {
    return this.mutedValue;
  }

  get state(): AudioOutputState {
    if (!getAudioContextCtor()) {
      return 'unsupported';
    }
    if (this.mutedValue) {
      return 'muted';
    }
    if (this.context && this.context.state === 'running') {
      return 'running';
    }
    return 'locked';
  }

  setMuted(muted: boolean): void {
    this.mutedValue = muted;
    if (muted) {
      this.clear();
    }
    this.emitState();
  }

  /**
   * ユーザー操作イベント内で呼び出し、AudioContext の構築と resume を行う。
   */
  async unlock(): Promise<boolean> {
    if (!getAudioContextCtor()) {
      this.emitState();
      return false;
    }

    try {
      await this.ensureInitialized();
      if (this.context && this.context.state !== 'running') {
        await this.context.resume();
      }
      this.emitState();
      return this.context?.state === 'running';
    } catch {
      this.emitState();
      return false;
    }
  }

  /**
   * ステレオインターリーブ Float32Array を再生キューへ送る。
   */
  pushSamples(samples: Float32Array): void {
    if (this.mutedValue || !this.context || this.context.state !== 'running') {
      return;
    }
    if (samples.length < 2) {
      return;
    }

    if (this.workletNode) {
      this.workletNode.port.postMessage(samples, [samples.buffer]);
      return;
    }

    if (this.scriptNode) {
      const limit = Math.min(samples.length, this.fallbackRing.length - this.fallbackAvailable);
      for (let i = 0; i < limit; i++) {
        this.fallbackRing[this.fallbackWritePos] = samples[i];
        this.fallbackWritePos = (this.fallbackWritePos + 1) % this.fallbackRing.length;
      }
      this.fallbackAvailable += limit;
    }
  }

  clear(): void {
    if (this.workletNode) {
      this.workletNode.port.postMessage({ type: 'clear' });
    }
    this.fallbackReadPos = 0;
    this.fallbackWritePos = 0;
    this.fallbackAvailable = 0;
  }

  async dispose(): Promise<void> {
    this.clear();
    this.workletNode?.disconnect();
    this.scriptNode?.disconnect();
    this.workletNode = null;
    this.scriptNode = null;
    if (this.context) {
      try {
        await this.context.close();
      } catch {
        // ignore close errors
      }
      this.context = null;
    }
    this.initPromise = null;
  }

  private async ensureInitialized(): Promise<void> {
    if (this.context) {
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      const Ctor = getAudioContextCtor();
      if (!Ctor) {
        return;
      }

      const ctx = new Ctor({ latencyHint: 'interactive' });
      this.context = ctx;
      ctx.addEventListener('statechange', () => this.emitState());
      this.onSampleRateReady?.(ctx.sampleRate);

      if (typeof AudioWorkletNode !== 'undefined' && ctx.audioWorklet) {
        try {
          const blob = new Blob([MzAudioWorkletSource], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          try {
            await ctx.audioWorklet.addModule(url);
          } finally {
            URL.revokeObjectURL(url);
          }

          const node = new AudioWorkletNode(ctx, WorkletName, {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [2],
          });
          node.connect(ctx.destination);
          this.workletNode = node;
          return;
        } catch {
          // Worklet 失敗時は ScriptProcessor へフォールバック
        }
      }

      const script = ctx.createScriptProcessor(ScriptBufferSize, 0, 2);
      script.onaudioprocess = (event) => {
        const left = event.outputBuffer.getChannelData(0);
        const right = event.outputBuffer.getChannelData(1);
        for (let i = 0; i < left.length; i++) {
          if (this.fallbackAvailable >= 2) {
            left[i] = this.fallbackRing[this.fallbackReadPos];
            right[i] = this.fallbackRing[this.fallbackReadPos + 1];
            this.fallbackReadPos = (this.fallbackReadPos + 2) % this.fallbackRing.length;
            this.fallbackAvailable -= 2;
          } else {
            left[i] = 0;
            right[i] = 0;
          }
        }
      };
      script.connect(ctx.destination);
      this.scriptNode = script;
    })();

    await this.initPromise;
  }

  private emitState(): void {
    this.onStateChange?.(this.state);
  }
}
