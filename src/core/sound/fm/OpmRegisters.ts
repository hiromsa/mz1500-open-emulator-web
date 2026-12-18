// BSD 3-Clause License
//
// Copyright (c) 2021, Aaron Giles
// All rights reserved.
//
// Ported to TypeScript for mz1500-open-emulator-web from ymfm (ymfm_opm.h / ymfm_opm.cpp).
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

import { absSinAttenuation, detuneAdjustment, opmKeyCodeToPhaseStep } from './FmTables';
import { bitfield, type OpDataCache, PhaseStepDynamic } from './YmfmHelpers';

export const OpmConsts = {
  Channels: 8,
  AllChannels: (1 << 8) - 1,
  Operators: 8 * 4,
  Registers: 0x100,
  WaveformLength: 0x400,
  LfoWaveformLength: 256,
  DefaultPrescale: 2,
  EgClockDivider: 3,
  RegMode: 0x14,
  StatusTimerA: 0x01,
  StatusTimerB: 0x02,
  StatusBusy: 0x80,
} as const;

const Detune2Delta = [
  0,
  Math.trunc((600 * 64 + 50) / 100),
  Math.trunc((781 * 64 + 50) / 100),
  Math.trunc((950 * 64 + 50) / 100),
] as const;

const FixedOperatorMap: readonly (readonly [number, number, number, number])[] = [
  [0, 16, 8, 24],
  [1, 17, 9, 25],
  [2, 18, 10, 26],
  [3, 19, 11, 27],
  [4, 20, 12, 28],
  [5, 21, 13, 29],
  [6, 22, 14, 30],
  [7, 23, 15, 31],
];

export class OpmRegisters {
  private readonly regData = new Uint8Array(OpmConsts.Registers);
  private readonly lfoWaveform: [Int16Array, Int16Array, Int16Array, Int16Array] = [
    new Int16Array(OpmConsts.LfoWaveformLength),
    new Int16Array(OpmConsts.LfoWaveformLength),
    new Int16Array(OpmConsts.LfoWaveformLength),
    new Int16Array(OpmConsts.LfoWaveformLength),
  ];
  private readonly waveform = new Uint16Array(OpmConsts.WaveformLength);

  private lfoCounter = 0;
  private noiseLfsr = 1;
  private noiseCounter = 0;
  private noiseStateValue = 0;
  private lfoAm = 0;

  constructor() {
    for (let i = 0; i < OpmConsts.WaveformLength; i++) {
      this.waveform[i] = absSinAttenuation(i) | (bitfield(i, 9) << 15);
    }

    for (let i = 0; i < OpmConsts.LfoWaveformLength; i++) {
      let am = i ^ 0xff;
      let pm = i & 0xff;
      this.lfoWaveform[0][i] = ((am | (pm << 8)) << 16) >> 16;

      am = bitfield(i, 7) !== 0 ? 0 : 0xff;
      pm = am ^ 0x80;
      this.lfoWaveform[1][i] = ((am | (pm << 8)) << 16) >> 16;

      am = bitfield(i, 7) !== 0 ? (i << 1) & 0xff : ((i ^ 0xff) << 1) & 0xff;
      pm = bitfield(i, 6) !== 0 ? am : ~am & 0xff;
      this.lfoWaveform[2][i] = ((am | (pm << 8)) << 16) >> 16;

      this.lfoWaveform[3][i] = 0;
    }
  }

  get noiseState(): number {
    return this.noiseStateValue;
  }

  reset(): void {
    this.regData.fill(0);
    for (let ch = 0; ch < OpmConsts.Channels; ch++) {
      this.regData[0x20 + ch] = 0xc0;
    }
  }

  getOperatorsForChannel(channel: number): readonly [number, number, number, number] {
    return FixedOperatorMap[channel];
  }

  write(index: number, data: number): { isKeyOn: boolean; channel: number; opmask: number } {
    const val = data & 0xff;
    if (index === 0x19) {
      this.regData[index + bitfield(val, 7)] = val;
    } else if (index !== 0x1a) {
      this.regData[index] = val;
    }

    if (index === 0x08) {
      return {
        isKeyOn: true,
        channel: bitfield(val, 0, 3),
        opmask: bitfield(val, 3, 4),
      };
    }

    return { isKeyOn: false, channel: 0, opmask: 0 };
  }

  clockNoiseAndLfo(): number {
    const freq = this.noiseFrequency();
    for (let rep = 0; rep < 2; rep++) {
      this.noiseLfsr = (this.noiseLfsr << 1) >>> 0;
      this.noiseLfsr =
        (this.noiseLfsr |
          (bitfield(this.noiseLfsr, 17) ^ bitfield(this.noiseLfsr, 14) ^ 1)) >>>
        0;

      if (this.noiseCounter >= freq) {
        this.noiseCounter = 0;
        this.noiseStateValue = bitfield(this.noiseLfsr, 17);
      } else {
        this.noiseCounter = (this.noiseCounter + 1) & 0xff;
      }
    }

    const rate = this.lfoRate();
    this.lfoCounter =
      (this.lfoCounter + ((0x10 | bitfield(rate, 0, 4)) << bitfield(rate, 4, 4))) >>> 0;

    if (this.lfoReset() !== 0) {
      this.lfoCounter = 0;
    }

    const lfo = bitfield(this.lfoCounter, 22, 8);
    const lfoNoise = bitfield(this.noiseLfsr, 17, 8);
    this.lfoWaveform[3][(lfo + 1) & 0xff] = (((lfoNoise | (lfoNoise << 8)) << 16) >> 16);

    const ampm = this.lfoWaveform[this.lfoWaveformSelect()][lfo];
    this.lfoAm = (((ampm & 0xff) * this.lfoAmDepth()) >> 7) & 0xff;
    return ((ampm >> 8) * this.lfoPmDepth()) >> 7;
  }

  lfoAmOffset(choffs: number): number {
    const amSensitivity = this.chLfoAmSens(choffs);
    return amSensitivity === 0 ? 0 : (this.lfoAm << (amSensitivity - 1)) >>> 0;
  }

  cacheOperatorData(choffs: number, opoffs: number, cache: OpDataCache): void {
    cache.waveform = this.waveform;

    const blockFreq = (cache.blockFreq = this.chBlockFreq(choffs));
    const keycode = bitfield(blockFreq, 8, 5);

    cache.detune = detuneAdjustment(this.opDetune(opoffs), keycode);
    cache.multiple = this.opMultiple(opoffs) * 2;
    if (cache.multiple === 0) {
      cache.multiple = 1;
    }

    cache.phaseStep =
      this.lfoPmDepth() === 0 || this.chLfoPmSens(choffs) === 0
        ? this.computePhaseStep(choffs, opoffs, cache, 0)
        : PhaseStepDynamic;

    cache.totalLevel = this.opTotalLevel(opoffs) << 3;

    let egSustain = this.opSustainLevel(opoffs);
    egSustain |= (egSustain + 1) & 0x10;
    cache.egSustain = egSustain << 5;

    const ksrVal = keycode >>> (this.opKsr(opoffs) ^ 3);
    cache.egRateAttack = effectiveRate(this.opAttackRate(opoffs) * 2, ksrVal);
    cache.egRateDecay = effectiveRate(this.opDecayRate(opoffs) * 2, ksrVal);
    cache.egRateSustain = effectiveRate(this.opSustainRate(opoffs) * 2, ksrVal);
    cache.egRateRelease = effectiveRate(this.opReleaseRate(opoffs) * 4 + 2, ksrVal);
  }

  computePhaseStep(choffs: number, _opoffs: number, cache: OpDataCache, lfoRawPm: number): number {
    let delta = Detune2Delta[this.opDetune2(_opoffs)];

    const pmSensitivity = this.chLfoPmSens(choffs);
    if (pmSensitivity !== 0) {
      if (pmSensitivity < 6) {
        delta += lfoRawPm >> (6 - pmSensitivity);
      } else {
        delta += lfoRawPm << (pmSensitivity - 5);
      }
    }

    const phaseStep = (opmKeyCodeToPhaseStep(cache.blockFreq, delta) + cache.detune) >>> 0;
    return (phaseStep * cache.multiple) >>> 1;
  }

  private byte(offset: number, start: number, count: number, extraOffset = 0): number {
    return bitfield(this.regData[offset + extraOffset], start, count);
  }

  private word(
    offset1: number,
    start1: number,
    count1: number,
    offset2: number,
    start2: number,
    count2: number,
    extraOffset = 0,
  ): number {
    return (
      (this.byte(offset1, start1, count1, extraOffset) << count2) |
      this.byte(offset2, start2, count2, extraOffset)
    );
  }

  lfoReset(): number {
    return this.byte(0x01, 1, 1);
  }
  noiseFrequency(): number {
    return this.byte(0x0f, 0, 5) ^ 0x1f;
  }
  noiseEnable(): number {
    return this.byte(0x0f, 7, 1);
  }
  timerAValue(): number {
    return this.word(0x10, 0, 8, 0x11, 0, 2);
  }
  timerBValue(): number {
    return this.byte(0x12, 0, 8);
  }
  csm(): number {
    return this.byte(0x14, 7, 1);
  }
  resetTimerB(): number {
    return this.byte(0x14, 5, 1);
  }
  resetTimerA(): number {
    return this.byte(0x14, 4, 1);
  }
  enableTimerB(): number {
    return this.byte(0x14, 3, 1);
  }
  enableTimerA(): number {
    return this.byte(0x14, 2, 1);
  }
  loadTimerB(): number {
    return this.byte(0x14, 1, 1);
  }
  loadTimerA(): number {
    return this.byte(0x14, 0, 1);
  }
  lfoRate(): number {
    return this.byte(0x18, 0, 8);
  }
  lfoAmDepth(): number {
    return this.byte(0x19, 0, 7);
  }
  lfoPmDepth(): number {
    return this.byte(0x1a, 0, 7);
  }
  lfoWaveformSelect(): number {
    return this.byte(0x1b, 0, 2);
  }

  chOutputAny(choffs: number): number {
    return this.byte(0x20, 6, 2, choffs);
  }
  chOutputLeft(choffs: number): number {
    return this.byte(0x20, 6, 1, choffs);
  }
  chOutputRight(choffs: number): number {
    return this.byte(0x20, 7, 1, choffs);
  }
  chFeedback(choffs: number): number {
    return this.byte(0x20, 3, 3, choffs);
  }
  chAlgorithm(choffs: number): number {
    return this.byte(0x20, 0, 3, choffs);
  }
  chBlockFreq(choffs: number): number {
    return this.word(0x28, 0, 7, 0x30, 2, 6, choffs);
  }
  chLfoPmSens(choffs: number): number {
    return this.byte(0x38, 4, 3, choffs);
  }
  chLfoAmSens(choffs: number): number {
    return this.byte(0x38, 0, 2, choffs);
  }

  opDetune(opoffs: number): number {
    return this.byte(0x40, 4, 3, opoffs);
  }
  opMultiple(opoffs: number): number {
    return this.byte(0x40, 0, 4, opoffs);
  }
  opTotalLevel(opoffs: number): number {
    return this.byte(0x60, 0, 7, opoffs);
  }
  opKsr(opoffs: number): number {
    return this.byte(0x80, 6, 2, opoffs);
  }
  opAttackRate(opoffs: number): number {
    return this.byte(0x80, 0, 5, opoffs);
  }
  opLfoAmEnable(opoffs: number): number {
    return this.byte(0xa0, 7, 1, opoffs);
  }
  opDecayRate(opoffs: number): number {
    return this.byte(0xa0, 0, 5, opoffs);
  }
  opDetune2(opoffs: number): number {
    return this.byte(0xc0, 6, 2, opoffs);
  }
  opSustainRate(opoffs: number): number {
    return this.byte(0xc0, 0, 5, opoffs);
  }
  opSustainLevel(opoffs: number): number {
    return this.byte(0xe0, 4, 4, opoffs);
  }
  opReleaseRate(opoffs: number): number {
    return this.byte(0xe0, 0, 4, opoffs);
  }
}

function effectiveRate(rawRate: number, ksr: number): number {
  return rawRate === 0 ? 0 : Math.min(rawRate + ksr, 63);
}
