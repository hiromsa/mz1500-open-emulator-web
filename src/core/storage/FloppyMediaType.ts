export const FloppyMediaType = {
  Media2D: 0x00,
  Media2DD: 0x10,
  Media2HD: 0x20,
  Media144: 0x30,
  Unknown: 0xff,
} as const;

export type FloppyMediaType = (typeof FloppyMediaType)[keyof typeof FloppyMediaType];

export function toFloppyMediaType(value: number): FloppyMediaType {
  switch (value & 0xff) {
    case FloppyMediaType.Media2D:
      return FloppyMediaType.Media2D;
    case FloppyMediaType.Media2DD:
      return FloppyMediaType.Media2DD;
    case FloppyMediaType.Media2HD:
      return FloppyMediaType.Media2HD;
    case FloppyMediaType.Media144:
      return FloppyMediaType.Media144;
    default:
      return FloppyMediaType.Unknown;
  }
}

export interface FloppyBankInfo {
  index: number;
  name: string;
  mediaType: FloppyMediaType;
  writeProtected: boolean;
  offset: number;
  size: number;
}
