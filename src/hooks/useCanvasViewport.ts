import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { HardwareConstants } from '../core/machine/HardwareConstants';
import type { Mz1500Machine } from '../core/machine/Mz1500Machine';
import type { ColorProfileMode } from '../core/video/ScreenColorPalette';

export type AspectMode = 'crt-4-3' | 'pixel-1-1';

export function isShortLandscapeViewport(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.innerWidth > window.innerHeight && window.innerHeight <= 520;
}

export function useCanvasViewport(
  machineRef: RefObject<Mz1500Machine | null>,
  aspectMode: AspectMode,
  integerSnap: boolean,
  colorProfile: ColorProfileMode,
  layoutTrigger: string,
) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const rgbaViewRef = useRef<Uint32Array | null>(null);
  const colorProfileRef = useRef(colorProfile);
  colorProfileRef.current = colorProfile;

  const [shortLandscape, setShortLandscape] = useState<boolean>(isShortLandscapeViewport);
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: 640,
    height: 480,
  });

  const renderCanvas = useCallback(() => {
    const machine = machineRef.current;
    const canvas = canvasRef.current;
    if (!machine || !canvas) {
      return;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      return;
    }

    if (!imageDataRef.current || !rgbaViewRef.current) {
      const imageData = ctx.createImageData(
        HardwareConstants.ScreenWidth,
        HardwareConstants.ScreenHeight,
      );
      imageDataRef.current = imageData;
      rgbaViewRef.current = new Uint32Array(imageData.data.buffer);
    }

    machine.writeRgbaPixels(rgbaViewRef.current, colorProfileRef.current);
    ctx.putImageData(imageDataRef.current, 0, 0);
  }, [machineRef]);

  useEffect(() => {
    renderCanvas();
  }, [colorProfile, renderCanvas]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const updateSize = () => {
      setShortLandscape(isShortLandscapeViewport());
      const rect = stage.getBoundingClientRect();
      const maxW = Math.max(160, Math.floor(rect.width));
      const maxH = Math.max(100, Math.floor(rect.height));

      if (aspectMode === 'pixel-1-1' && integerSnap) {
        const scale = Math.max(
          1,
          Math.floor(
            Math.min(maxW / HardwareConstants.ScreenWidth, maxH / HardwareConstants.ScreenHeight),
          ),
        );
        const w = HardwareConstants.ScreenWidth * scale;
        const h = HardwareConstants.ScreenHeight * scale;
        if (w <= maxW && h <= maxH) {
          setCanvasSize({ width: w, height: h });
          return;
        }
      }

      const ratio =
        aspectMode === 'pixel-1-1'
          ? HardwareConstants.ScreenWidth / HardwareConstants.ScreenHeight
          : 4 / 3;
      let width = maxW;
      let height = Math.round(width / ratio);
      if (height > maxH) {
        height = maxH;
        width = Math.round(height * ratio);
      }
      setCanvasSize({ width, height });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(stage);
    window.addEventListener('orientationchange', updateSize);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('orientationchange', updateSize);
      window.removeEventListener('resize', updateSize);
    };
  }, [aspectMode, integerSnap, layoutTrigger]);

  return {
    stageRef,
    canvasRef,
    canvasSize,
    shortLandscape,
    renderCanvas,
  };
}
