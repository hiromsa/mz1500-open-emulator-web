/**
 * Z80 I/O ポート空間 (IN/OUT 命令) に接続されるデバイス。
 */
export interface IoPortDevice {
  handlesPort(address: number): boolean;
  readPort(address: number): number;
  writePort(address: number, value: number): void;
}

/**
 * メモリマップド I/O 領域 (E000h-E00Fh) に接続されるデバイス。
 */
export interface MemoryMappedDevice {
  handlesAddress(address: number): boolean;
  read(address: number): number;
  write(address: number, value: number): void;
}
