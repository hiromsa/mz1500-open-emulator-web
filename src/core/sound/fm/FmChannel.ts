// BSD 3-Clause License
//
// Copyright (c) 2021, Aaron Giles
// All rights reserved.
//
// Ported to TypeScript for mz1500-open-emulator-web from ymfm (ymfm_fm.h / ymfm_fm.ipp).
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

import type { FmOperator } from './FmOperator';
import { AlgorithmOps } from './FmTables';
import type { OpmRegisters } from './OpmRegisters';
import { bitfield, clampInt, type KeyOnType } from './YmfmHelpers';

function toInt16(value: number): number {
  return (value << 16) >> 16;
}

export class FmChannel {
  private readonly regs: OpmRegisters;
  private readonly choffs: number;
  private readonly operators: FmOperator[] = [];
  private readonly opout = new Int16Array(8);

  private feedback0 = 0;
  private feedback1 = 0;
  private feedbackIn = 0;

  constructor(regs: OpmRegisters, choffs: number) {
    this.regs = regs;
    this.choffs = choffs;
  }

  assign(index: number, op: FmOperator): void {
    this.operators[index] = op;
    op.setChoffs(this.choffs);
  }

  reset(): void {
    this.feedback0 = 0;
    this.feedback1 = 0;
    this.feedbackIn = 0;
  }

  keyOnOff(states: number, type: KeyOnType): void {
    for (let opnum = 0; opnum < 4; opnum++) {
      this.operators[opnum].keyOnOff(bitfield(states, opnum), type);
    }
  }

  prepare(): boolean {
    let activeMask = 0;
    for (let opnum = 0; opnum < 4; opnum++) {
      if (this.operators[opnum].prepare()) {
        activeMask |= 1 << opnum;
      }
    }
    return activeMask !== 0;
  }

  clock(envCounter: number, lfoRawPm: number): void {
    this.feedback0 = this.feedback1;
    this.feedback1 = this.feedbackIn;

    for (let opnum = 0; opnum < 4; opnum++) {
      this.operators[opnum].clock(envCounter, lfoRawPm);
    }
  }

  output4Op(): { left: number; right: number } {
    const amOffset = this.regs.lfoAmOffset(this.choffs);

    let opmod = 0;
    const feedback = this.regs.chFeedback(this.choffs);
    if (feedback !== 0) {
      opmod = (this.feedback0 + this.feedback1) >> (10 - feedback);
    }

    const op1Value = toInt16(
      this.operators[0].computeVolume((this.operators[0].phase() + opmod) >>> 0, amOffset),
    );
    this.feedbackIn = op1Value;

    if (this.regs.chOutputAny(this.choffs) === 0) {
      return { left: 0, right: 0 };
    }

    const algorithmOps = AlgorithmOps[this.regs.chAlgorithm(this.choffs)];

    this.opout[0] = 0;
    this.opout[1] = op1Value;

    opmod = this.opout[bitfield(algorithmOps, 0, 1)] >> 1;
    this.opout[2] = toInt16(
      this.operators[1].computeVolume((this.operators[1].phase() + opmod) >>> 0, amOffset),
    );
    this.opout[5] = toInt16(this.opout[1] + this.opout[2]);

    opmod = this.opout[bitfield(algorithmOps, 1, 3)] >> 1;
    this.opout[3] = toInt16(
      this.operators[2].computeVolume((this.operators[2].phase() + opmod) >>> 0, amOffset),
    );
    this.opout[6] = toInt16(this.opout[1] + this.opout[3]);
    this.opout[7] = toInt16(this.opout[2] + this.opout[3]);

    let result: number;
    if (this.regs.noiseEnable() !== 0 && this.choffs === 7) {
      result = this.operators[3].computeNoiseVolume(amOffset);
    } else {
      opmod = this.opout[bitfield(algorithmOps, 4, 3)] >> 1;
      result = this.operators[3].computeVolume((this.operators[3].phase() + opmod) >>> 0, amOffset);
    }

    const clipMax = 32767;
    const clipMin = -clipMax - 1;
    if (bitfield(algorithmOps, 7) !== 0) {
      result = clampInt(result + this.opout[1], clipMin, clipMax);
    }
    if (bitfield(algorithmOps, 8) !== 0) {
      result = clampInt(result + this.opout[2], clipMin, clipMax);
    }
    if (bitfield(algorithmOps, 9) !== 0) {
      result = clampInt(result + this.opout[3], clipMin, clipMax);
    }

    return {
      left: this.regs.chOutputLeft(this.choffs) !== 0 ? result : 0,
      right: this.regs.chOutputRight(this.choffs) !== 0 ? result : 0,
    };
  }
}
