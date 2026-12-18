// BSD 3-Clause License
//
// Copyright (c) 2021, Aaron Giles
// All rights reserved.
//
// Ported to TypeScript for mz1500-open-emulator-web from ymfm (ymfm.h / ymfm_fm.h).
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

export const EnvelopeState = {
  Attack: 1,
  Decay: 2,
  Sustain: 3,
  Release: 4,
} as const;

export type EnvelopeState = (typeof EnvelopeState)[keyof typeof EnvelopeState];

export const KeyOnType = {
  Normal: 0,
  Csm: 2,
} as const;

export type KeyOnType = (typeof KeyOnType)[keyof typeof KeyOnType];

export const PhaseStepDynamic = 1;

export interface OpDataCache {
  waveform: Uint16Array | null;
  phaseStep: number;
  totalLevel: number;
  blockFreq: number;
  detune: number;
  multiple: number;
  egSustain: number;
  egRateAttack: number;
  egRateDecay: number;
  egRateSustain: number;
  egRateRelease: number;
}

export function createOpDataCache(): OpDataCache {
  return {
    waveform: null,
    phaseStep: 0,
    totalLevel: 0,
    blockFreq: 0,
    detune: 0,
    multiple: 0,
    egSustain: 0,
    egRateAttack: 0,
    egRateDecay: 0,
    egRateSustain: 0,
    egRateRelease: 0,
  };
}

export function getEgRateFromCache(cache: OpDataCache, state: EnvelopeState): number {
  switch (state) {
    case EnvelopeState.Attack:
      return cache.egRateAttack;
    case EnvelopeState.Decay:
      return cache.egRateDecay;
    case EnvelopeState.Sustain:
      return cache.egRateSustain;
    default:
      return cache.egRateRelease;
  }
}

export function bitfield(value: number, start: number, length = 1): number {
  return (value >>> start) & ((1 << length) - 1);
}

export function clampInt(value: number, minVal: number, maxVal: number): number {
  if (value < minVal) return minVal;
  if (value > maxVal) return maxVal;
  return value;
}

/**
 * YM3012 外部 DAC 3.10 floating-point 丸め (roundtrip_fp in ymfm.h)。
 */
export function roundtripFp(value: number): number {
  const v = value | 0;
  if (v < -32768) return -32768;
  if (v > 32767) return 32767;

  const scanValue = v ^ (v >> 31);
  const leadingZeros = Math.clz32((scanValue << 17) >>> 0);
  const exponent = Math.max(7 - leadingZeros, 1);
  const mask = (1 << (exponent - 1)) - 1;
  return v & ~mask;
}
