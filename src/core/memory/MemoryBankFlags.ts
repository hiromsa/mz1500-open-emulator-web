/**
 * OUT E0h-E6h により制御される MZ-1500 のメモリバンクフラグ。
 */
export const MemoryBankFlags = {
  None: 0,
  /** 0000h-0FFFh をモニタ (IPL) ROM に切替 (E2h で ON, E0h で OFF) */
  MonitorLow: 0x01,
  /** D000h-FFFFh を VRAM / MMIO / EXT ROM に切替 (E3h で ON, E1h で OFF) */
  MonitorHigh: 0x02,
  /** D000h-EFFFh に PCG RAM (または CG ROM) をマップ (E5h で ON, E6h で OFF) */
  Pcg: 0x20,
} as const;
