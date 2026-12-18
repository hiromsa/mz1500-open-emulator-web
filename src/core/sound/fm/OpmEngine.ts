// BSD 3-Clause License
//
// Copyright (c) 2021, Aaron Giles
// All rights reserved.
//
// Ported to TypeScript for mz1500-open-emulator-web from ymfm (ymfm_fm.ipp / ymfm_opm.cpp).
//
// Redistribution and use in source and binary forms, with or without
// modification, are permitted provided that the following conditions are met:
//
// 1. Redistributions of source code must retain the above copyright notice, this
//    list of conditions and the following disclaimer.
// 2. Redistributions in binary form must reproduce the above copyright notice,
//    this list of conditions and the following disclaimer in the documentation
//    and/or other materials provided with the distribution.
// 3. Neither the name of the copyright holder nor the names of its
//    contributors may be used to endorse or promote products derived from
//    this software without specific prior written permission.
//
// THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
// AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
// IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
// DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
// FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
// DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
// SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
// CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
// OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
// OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

import { FmChannel } from './FmChannel';
import { FmOperator } from './FmOperator';
import { OpmConsts, OpmRegisters } from './OpmRegisters';
import { bitfield, KeyOnType, roundtripFp } from './YmfmHelpers';

const ChannelMeterFullScale = 16384.0;

export class OpmEngine {
  static readonly ChipClocksPerSample = OpmConsts.Operators * OpmConsts.DefaultPrescale; // 64

  private readonly regs = new OpmRegisters();
  private readonly channels: FmChannel[] = [];
  private readonly operators: FmOperator[] = [];
  private readonly timerRunning = [false, false];
  private readonly timerRemainingClocks = [-1, -1];
  private readonly mutedChannels = new Array<boolean>(OpmConsts.Channels).fill(false);
  private readonly batchPeaks = new Int32Array(OpmConsts.Channels);
  private readonly channelLevels = new Float32Array(OpmConsts.Channels);

  private envCounter = 0;
  private statusValue = 0;
  private readonly irqMask = OpmConsts.StatusTimerA | OpmConsts.StatusTimerB;
  private irqState = false;
  private totalClocks = 0;
  private activeChannels: number = OpmConsts.AllChannels;
  private modifiedChannels: number = OpmConsts.AllChannels;
  private prepareCount = 0;

  constructor() {
    for (let ch = 0; ch < OpmConsts.Channels; ch++) {
      this.channels.push(new FmChannel(this.regs, ch));
    }
    for (let op = 0; op < OpmConsts.Operators; op++) {
      this.operators.push(new FmOperator(this.regs, op));
    }
    for (let ch = 0; ch < OpmConsts.Channels; ch++) {
      const map = this.regs.getOperatorsForChannel(ch);
      for (let index = 0; index < 4; index++) {
        this.channels[ch].assign(index, this.operators[map[index]]);
      }
    }
  }

  get irqRequested(): boolean {
    return this.irqState;
  }

  get status(): number {
    return this.statusValue & ~OpmConsts.StatusBusy;
  }

  reset(): void {
    this.setResetStatus(0, 0xff);
    this.regs.reset();
    this.write(OpmConsts.RegMode, 0);

    for (let ch = 0; ch < OpmConsts.Channels; ch++) {
      this.channels[ch].reset();
    }
    for (let op = 0; op < OpmConsts.Operators; op++) {
      this.operators[op].reset();
    }

    this.envCounter = 0;
    this.totalClocks = 0;
    this.activeChannels = OpmConsts.AllChannels;
    this.modifiedChannels = OpmConsts.AllChannels;
    this.prepareCount = 0;
    this.batchPeaks.fill(0);
    this.channelLevels.fill(0);
  }

  setChannelMuted(channel: number, muted: boolean): void {
    this.mutedChannels[channel & 7] = muted;
  }

  isChannelMuted(channel: number): boolean {
    return this.mutedChannels[channel & 7];
  }

  getChannelLevel(channel: number): number {
    return this.channelLevels[channel & 7];
  }

  clearBatchPeaks(): void {
    this.batchPeaks.fill(0);
  }

  updateChannelLevels(): void {
    for (let ch = 0; ch < OpmConsts.Channels; ch++) {
      this.channelLevels[ch] = this.mutedChannels[ch]
        ? 0
        : Math.min(1, Math.max(0, this.batchPeaks[ch] / ChannelMeterFullScale));
    }
  }

  write(regnum: number, data: number): void {
    const val = data & 0xff;
    if (regnum === OpmConsts.RegMode) {
      this.handleModeWrite(val);
      return;
    }

    this.modifiedChannels = OpmConsts.AllChannels;
    const keyon = this.regs.write(regnum, val);
    if (keyon.isKeyOn && keyon.channel < OpmConsts.Channels) {
      this.channels[keyon.channel].keyOnOff(keyon.opmask, KeyOnType.Normal);
    }
  }

  advanceTimers(clocks: number): void {
    let remaining = clocks;
    while (remaining > 0) {
      let step = remaining;
      if (this.timerRemainingClocks[0] > 0 && this.timerRemainingClocks[0] < step) {
        step = this.timerRemainingClocks[0];
      }
      if (this.timerRemainingClocks[1] > 0 && this.timerRemainingClocks[1] < step) {
        step = this.timerRemainingClocks[1];
      }

      remaining -= step;
      for (let t = 0; t < 2; t++) {
        if (this.timerRemainingClocks[t] > 0) {
          this.timerRemainingClocks[t] -= step;
          if (this.timerRemainingClocks[t] <= 0) {
            this.engineTimerExpired(t);
          }
        }
      }
    }
  }

  generateSample(): { left: number; right: number } {
    this.totalClocks = (this.totalClocks + 1) & 0xff;

    if (this.modifiedChannels !== 0 || this.prepareCount++ >= 4096) {
      this.activeChannels = 0;
      for (let ch = 0; ch < OpmConsts.Channels; ch++) {
        if (this.channels[ch].prepare()) {
          this.activeChannels |= 1 << ch;
        }
      }
      this.modifiedChannels = 0;
      this.prepareCount = 0;
    }

    this.envCounter = (this.envCounter + 1) >>> 0;
    if (bitfield(this.envCounter, 0, 2) === OpmConsts.EgClockDivider) {
      this.envCounter = (this.envCounter + (4 - OpmConsts.EgClockDivider)) >>> 0;
    }

    const lfoRawPm = this.regs.clockNoiseAndLfo();
    for (let ch = 0; ch < OpmConsts.Channels; ch++) {
      this.channels[ch].clock(this.envCounter, lfoRawPm);
    }

    let outLeft = 0;
    let outRight = 0;
    for (let ch = 0; ch < OpmConsts.Channels; ch++) {
      if (bitfield(this.activeChannels, ch) !== 0) {
        const chOut = this.channels[ch].output4Op();
        if (!this.mutedChannels[ch]) {
          outLeft += chOut.left;
          outRight += chOut.right;
          const peak = Math.max(Math.abs(chOut.left), Math.abs(chOut.right));
          if (peak > this.batchPeaks[ch]) {
            this.batchPeaks[ch] = peak;
          }
        }
      }
    }

    return {
      left: roundtripFp(outLeft),
      right: roundtripFp(outRight),
    };
  }

  private handleModeWrite(data: number): void {
    this.modifiedChannels = OpmConsts.AllChannels;
    this.regs.write(OpmConsts.RegMode, data);

    let resetMask = 0;
    if (this.regs.resetTimerB() !== 0) {
      resetMask |= OpmConsts.StatusTimerB;
    }
    if (this.regs.resetTimerA() !== 0) {
      resetMask |= OpmConsts.StatusTimerA;
    }

    this.setResetStatus(0, resetMask);
    this.updateTimer(1, this.regs.loadTimerB() !== 0, -(this.totalClocks & 15));
    this.updateTimer(0, this.regs.loadTimerA() !== 0, 0);
  }

  private updateTimer(tnum: number, enable: boolean, deltaClocks: number): void {
    if (enable && !this.timerRunning[tnum]) {
      let period =
        tnum === 0
          ? 1024 - this.regs.timerAValue()
          : 16 * (256 - this.regs.timerBValue());
      period += deltaClocks;
      this.timerRemainingClocks[tnum] = period * OpmEngine.ChipClocksPerSample;
      this.timerRunning[tnum] = true;
    } else if (!enable) {
      this.timerRemainingClocks[tnum] = -1;
      this.timerRunning[tnum] = false;
    }
  }

  private engineTimerExpired(tnum: number): void {
    if (tnum === 0 && this.regs.enableTimerA() !== 0) {
      this.setResetStatus(OpmConsts.StatusTimerA, 0);
    } else if (tnum === 1 && this.regs.enableTimerB() !== 0) {
      this.setResetStatus(OpmConsts.StatusTimerB, 0);
    }

    if (tnum === 0 && this.regs.csm() !== 0) {
      for (let ch = 0; ch < OpmConsts.Channels; ch++) {
        this.channels[ch].keyOnOff(0xf, KeyOnType.Csm);
        this.modifiedChannels |= 1 << ch;
      }
    }

    this.timerRunning[tnum] = false;
    this.updateTimer(tnum, true, 0);
  }

  private setResetStatus(set: number, reset: number): void {
    this.statusValue = (this.statusValue | set) & ~(reset | OpmConsts.StatusBusy) & 0xff;
    this.irqState = (this.statusValue & this.irqMask) !== 0;
  }
}
