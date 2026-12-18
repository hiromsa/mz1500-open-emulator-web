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

import { attenuationIncrement, attenuationToVolume } from './FmTables';
import { OpmConsts, type OpmRegisters } from './OpmRegisters';
import {
  bitfield,
  createOpDataCache,
  EnvelopeState,
  getEgRateFromCache,
  KeyOnType,
  PhaseStepDynamic,
} from './YmfmHelpers';

const EgQuiet = 0x380;

export class FmOperator {
  private readonly regs: OpmRegisters;
  private readonly opoffs: number;
  private readonly cache = createOpDataCache();

  private choffs = 0;
  private phaseValue = 0;
  private envAttenuation = 0x3ff;
  private envState: EnvelopeState = EnvelopeState.Release;
  private keyState = 0;
  private keyOnLive = 0;

  constructor(regs: OpmRegisters, opoffs: number) {
    this.regs = regs;
    this.opoffs = opoffs;
  }

  setChoffs(value: number): void {
    this.choffs = value;
  }

  reset(): void {
    this.phaseValue = 0;
    this.envAttenuation = 0x3ff;
    this.envState = EnvelopeState.Release;
    this.keyState = 0;
    this.keyOnLive = 0;
  }

  prepare(): boolean {
    this.regs.cacheOperatorData(this.choffs, this.opoffs, this.cache);

    this.clockKeyState(this.keyOnLive !== 0 ? 1 : 0);
    this.keyOnLive &= ~(1 << KeyOnType.Csm);

    return this.envState !== EnvelopeState.Release || this.envAttenuation < EgQuiet;
  }

  clock(envCounter: number, lfoRawPm: number): void {
    if (bitfield(envCounter, 0, 2) === 0) {
      this.clockEnvelope(envCounter >>> 2);
    }
    this.clockPhase(lfoRawPm);
  }

  phase(): number {
    return this.phaseValue >>> 10;
  }

  computeVolume(modPhase: number, amOffset: number): number {
    if (this.envAttenuation > EgQuiet || this.cache.waveform === null) {
      return 0;
    }

    const sinAttenuation = this.cache.waveform[modPhase & (OpmConsts.WaveformLength - 1)];
    const envAtten = this.envelopeAttenuation(amOffset) << 2;
    const result = attenuationToVolume((sinAttenuation & 0x7fff) + envAtten);
    return bitfield(sinAttenuation, 15) !== 0 ? -result : result;
  }

  computeNoiseVolume(amOffset: number): number {
    const result = (this.envelopeAttenuation(amOffset) ^ 0x3ff) << 1;
    return bitfield(this.regs.noiseState, 0) !== 0 ? -result : result;
  }

  keyOnOff(on: number, type: KeyOnType): void {
    const bit = 1 << type;
    this.keyOnLive = ((this.keyOnLive & ~bit) | (bitfield(on, 0) << type)) & 0xff;
  }

  private startAttack(): void {
    if (this.envState === EnvelopeState.Attack) {
      return;
    }

    this.envState = EnvelopeState.Attack;
    this.phaseValue = 0;

    if (this.cache.egRateAttack >= 62) {
      this.envAttenuation = 0;
    }
  }

  private startRelease(): void {
    if (this.envState >= EnvelopeState.Release) {
      return;
    }
    this.envState = EnvelopeState.Release;
  }

  private clockKeyState(nextKeyState: number): void {
    if ((nextKeyState ^ this.keyState) !== 0) {
      this.keyState = nextKeyState & 0xff;
      if (nextKeyState !== 0) {
        this.startAttack();
      } else {
        this.startRelease();
      }
    }
  }

  private clockEnvelope(envCounter: number): void {
    if (this.envState === EnvelopeState.Attack && this.envAttenuation === 0) {
      this.envState = EnvelopeState.Decay;
    }

    if (this.envState === EnvelopeState.Decay && this.envAttenuation >= this.cache.egSustain) {
      this.envState = EnvelopeState.Sustain;
    }

    const rate = getEgRateFromCache(this.cache, this.envState);
    const rateShift = rate >>> 2;
    const shifted = (envCounter << rateShift) >>> 0;

    if (bitfield(shifted, 0, 11) !== 0) {
      return;
    }

    const relevantBits = bitfield(shifted, rateShift <= 11 ? 11 : rateShift, 3);
    const increment = attenuationIncrement(rate, relevantBits);

    if (this.envState === EnvelopeState.Attack) {
      if (rate < 62) {
        this.envAttenuation = (this.envAttenuation + ((~this.envAttenuation * increment) >> 4)) & 0xffff;
      }
    } else {
      this.envAttenuation = (this.envAttenuation + increment) & 0xffff;
      if (this.envAttenuation >= 0x400) {
        this.envAttenuation = 0x3ff;
      }
    }
  }

  private clockPhase(lfoRawPm: number): void {
    let phaseStep = this.cache.phaseStep;
    if (phaseStep === PhaseStepDynamic) {
      phaseStep = this.regs.computePhaseStep(this.choffs, this.opoffs, this.cache, lfoRawPm);
    }
    this.phaseValue = (this.phaseValue + phaseStep) >>> 0;
  }

  private envelopeAttenuation(amOffset: number): number {
    let result = this.envAttenuation;
    if (this.regs.opLfoAmEnable(this.opoffs) !== 0) {
      result += amOffset;
    }
    result += this.cache.totalLevel;
    return Math.min(result, 0x3ff);
  }
}
