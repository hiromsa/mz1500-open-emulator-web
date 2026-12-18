import { useMemo } from 'react';
import { buildGraphicGlyphSvgPath } from '../input/mz1500GraphicGlyphs';

interface GraphicGlyphIconProps {
  charCode: number;
  fontRom?: Uint8Array | null;
  fontRevision?: string;
  className?: string;
}

export function GraphicGlyphIcon({
  charCode,
  fontRom,
  fontRevision = '',
  className = 'h-3 w-3',
}: GraphicGlyphIconProps) {
  const pathData = useMemo(() => {
    void fontRevision;
    return buildGraphicGlyphSvgPath(fontRom, charCode);
  }, [fontRom, fontRevision, charCode]);

  if (!pathData) {
    return null;
  }

  return (
    <svg
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      <path d={pathData} fill="currentColor" />
    </svg>
  );
}
