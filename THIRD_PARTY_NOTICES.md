# Third-Party Notices and Credits

This project (`mz1500-open-emulator-web`) is licensed under the **GNU General Public License Version 2 or later (GPL-2.0-or-later)**. See [LICENSE](LICENSE) for the full license text.

```text
Copyright (c) 2026 ほたて (hiromsa)
```

## Referenced / Ported Implementations

### mz1500-open-emulator
- Author: ほたて (hiromsa)
- URL: <https://github.com/hiromsa/mz1500-open-emulator>
- License: GNU General Public License Version 2 or later

### Common Source Code Project (CSP)
- Author: Toshiya Takeda
- URL: <http://takeda-toshiya.my.coocan.jp/common/index.html>
- License: GNU General Public License Version 2 or later
- Hardware behavior and timing models (i8253, i8255, Z80 PIO, Z80 SIO, SN76489AN, MB8876 FDC, D88 / QDF / CMT handling, Pcm1Bit, and MZ-1500 memory/video timings) are ported via `mz1500-open-emulator`.

### ymfm
- Author: Aaron Giles
- URL: <https://github.com/aaronsgiles/ymfm>
- License: BSD 3-Clause License
- Files under `src/core/sound/fm/` port the YM2151 (OPM) synthesis engine from `ymfm`:

```text
BSD 3-Clause License

Copyright (c) 2021, Aaron Giles
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### Z80dotNet / TypeScript Z80 Core
- Original Author: Konamiman (<https://github.com/Konamiman/Z80dotNet>)
- TypeScript Port: `mz1500_sound_ide` (hiromsa), further extended for MZ-1500 IM2 interrupt sources and video wait states.
- License: MIT License

```text
Copyright (C) 2014 Konamiman (www.konamiman.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of this software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

(a) the above copyright notice(s) and this permission notice appear in all copies
of the Software, (b) both the above copyright notice(s) and this permission notice
appear in associated documentation, and (c) there is clear notice in modified
pieces of the Software as well as in the documentation associated with the
Software that the Software has been modified.
```

## Bundled Default Open ROM / Open Font

### mz1500-open-monitor (`public/roms/IPL.ROM`, `public/roms/EXT.ROM`)
- Author: Hiromichi Sato (hiromsa)
- URL: <https://github.com/hiromsa/mz1500-open-monitor>
- License: MIT License (`Copyright (c) 2026 Hiromichi Sato (hiromsa)`)

### mz1500-open-font (`public/roms/FONT.ROM`)
- Author: Hiromichi Sato (hiromsa)
- URL: <https://github.com/hiromsa/mz1500-open-font>
- License: MIT License (`Copyright (c) 2026 Hiromichi Sato (hiromsa)`)

### ZEXDOC (Z80 instruction set exerciser) / FUSE Z80 Instruction Tests
- Authors: Frank D. Cringle (`zexdoc`), Philip Kendall and Fuse contributors (`tests.in` / `tests.expected`)
- License: GNU General Public License Version 2 or later
- Used as automated verification fixtures under `src/core/z80/__tests__/fixtures/`.

## Dependencies (npm Packages)
- **React / React DOM** (MIT License)
- **Lucide React** (ISC License)
- **Tailwind CSS / @tailwindcss/vite** (MIT License)
- **Vite** (MIT License)
- **Vitest** (MIT License)
- **TypeScript** (Apache License 2.0)
