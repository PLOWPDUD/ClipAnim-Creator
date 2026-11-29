import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Icons } from '../Icons';
import { ToolType, Frame, Layer, LayerFolder, SelectionState, ShapeType, BrushType, OnionSkinSettings, BackgroundSettings, Point, SymmetryMode, Actor } from '../types';
import { floodFill, magicWandSelect, lassoSelect, mergeWandSelections, deselectWandGap, pasteImageIntoWandSelection } from '../utils/drawingUtils';

export interface CanvasAreaHandle {
  resetView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setPanX: (x: number) => void;
  setPanY: (y: number) => void;
}

interface CanvasAreaProps {
  currentFrame: Frame;
  layers: Layer[];
  layerFolders?: LayerFolder[];
  activeLayerId: string;
  onUpdateLayer: (layerId: string, dataUrl: string) => void;
  tool: ToolType;
  brushType: BrushType;
  shapeType: ShapeType;
  color: string;
  strokeWidth: number;
  beforeFrames?: Frame[];
  afterFrames?: Frame[];
  onionSkin: boolean;
  onionSkinSettings: OnionSkinSettings;
  showGrid: boolean;
  isPlaying: boolean;
  
  // Selection Props
  selection: SelectionState | null;
  onSelectionCreate: (data: SelectionState) => void;
  onSelectionUpdate: (data: SelectionState | null) => void;
  onSelectionCommit: (override?: SelectionState) => void;
  onSelectionDelete: () => void;
  onSelectionMakeSymbol?: (override?: SelectionState) => void;

  // Canvas Settings
  canvasWidth: number;
  canvasHeight: number;
  background: BackgroundSettings;
  backgroundImage: string | null;

  // Text Tool
  textToolFont: string;
  
  // Fill Tool
  fillOpacity: number;
  fillTolerance: number;
  smoothing: number;
  deviceType: 'mobile' | 'pc' | null;
  onColorPick: (color: string) => void;
  cameraMode: boolean;
  onToggleCameraMode: () => void;
  symmetryMode: SymmetryMode;
  onApplyMotionPath: (points: Point[]) => void;
  actors?: Actor[];
  onSelectActor?: (actorId: string) => void;
  isRulerMode?: boolean;
  onToggleRulerMode?: () => void;
}

const getMixBlendMode = (mode: GlobalCompositeOperation): any => {
    if (mode === 'source-over') return 'normal';
    const supported = ['multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'];
    if (supported.includes(mode)) return mode;
    return 'normal';
};

const getResizeCursor = (handle: string, rotation: number, scaleX: number, scaleY: number) => {
    let baseAngle = 0;
    if (handle === 'resize-tl') baseAngle = 315;
    else if (handle === 'resize-tr') baseAngle = 45;
    else if (handle === 'resize-br') baseAngle = 135;
    else if (handle === 'resize-bl') baseAngle = 225;
    else if (handle === 'resize-l') baseAngle = 270;
    else if (handle === 'resize-r') baseAngle = 90;

    if (scaleX < 0) {
        if (baseAngle === 315) baseAngle = 45;
        else if (baseAngle === 45) baseAngle = 315;
        else if (baseAngle === 135) baseAngle = 225;
        else if (baseAngle === 225) baseAngle = 135;
        else if (baseAngle === 270) baseAngle = 90;
        else if (baseAngle === 90) baseAngle = 270;
    }
    if (scaleY < 0) {
        if (baseAngle === 315) baseAngle = 225;
        else if (baseAngle === 45) baseAngle = 135;
        else if (baseAngle === 135) baseAngle = 45;
        else if (baseAngle === 225) baseAngle = 315;
    }

    let angle = (baseAngle + rotation) % 360;
    if (angle < 0) angle += 360;

    const sector = Math.round(angle / 45) % 8;
    switch (sector) {
        case 0: return 'ns-resize';
        case 1: return 'nesw-resize';
        case 2: return 'ew-resize';
        case 3: return 'nwse-resize';
        case 4: return 'ns-resize';
        case 5: return 'nesw-resize';
        case 6: return 'ew-resize';
        case 7: return 'nwse-resize';
    }
    return 'nwse-resize';
};

export const CanvasArea = forwardRef<CanvasAreaHandle, CanvasAreaProps>(({
  currentFrame,
  layers,
  layerFolders = [],
  activeLayerId,
  onUpdateLayer,
  tool,
  brushType,
  shapeType,
  color,
  strokeWidth,
  beforeFrames = [],
  afterFrames = [],
  onionSkin,
  onionSkinSettings,
  showGrid,
  isPlaying,
  selection,
  onSelectionCreate,
  onSelectionUpdate,
  onSelectionCommit,
  onSelectionDelete,
  onSelectionMakeSymbol,
  canvasWidth,
  canvasHeight,
  background,
  backgroundImage,
  textToolFont,
  fillOpacity,
  fillTolerance,
  smoothing,
  deviceType,
  onColorPick,
  cameraMode,
  onToggleCameraMode,
  symmetryMode,
  onApplyMotionPath,
  actors = [],
  onSelectActor,
  isRulerMode = false,
}, ref) => {
  const { t } = useTranslation();
  console.log('CanvasArea render', { layers, activeLayerId });
  const activeCanvasRef = useRef<HTMLCanvasElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const selectionOverlayRef = useRef<HTMLDivElement>(null);
  const selectionCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskImageRef = useRef<HTMLImageElement | null>(null);
  const selectionMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const anchorPointRef = useRef<HTMLDivElement>(null);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const lassoPoints = useRef<{x: number, y: number}[]>([]);
  const latestSelectionState = useRef<SelectionState | null>(null);

  // Ruler straight line drawing state & refs
  const lastRulerPoint = useRef<{ x: number; y: number } | null>(null);
  const quickRulerTimer = useRef<any>(null);
  const isQuickRulerSnapped = useRef<boolean>(false);
  const holdStartPoint = useRef<{ x: number; y: number } | null>(null);
  const [rulerHUD, setRulerHUD] = useState<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    length: number;
    angle: number;
    isSnapped: boolean;
  } | null>(null);

  const transform = useRef({ scale: 1, x: 0, y: 0, rotation: 0 });
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const isGesture = useRef(false);
  const gestureLocked = useRef(false);
  const isDrawing = useRef(false);
  const isDrawingOnSelectionRef = useRef(false);
  
  const initialPinchDistance = useRef<number | null>(null);
  const initialAngle = useRef<number | null>(null);
  const startRotation = useRef<number>(0);
  const lastPanPoint = useRef<{ x: number; y: number } | null>(null);

  // Pre-stroke snapshots for non-destructive gesture rollback
  const preStrokeCanvasSnapshot = useRef<ImageData | null>(null);
  const preStrokeSelectionSnapshot = useRef<ImageData | null>(null);
  const pendingTapAction = useRef<{ tool: ToolType; x: number; y: number; mx: number; my: number } | null>(null);

  // Tracking movement to distinguish tap from drag
  const hasMoved = useRef(false);
  const drawStart = useRef<{x: number, y: number} | null>(null);
  const points = useRef<{x: number, y: number}[]>([]);
  const symmetryPathPoints = useRef<Record<string, {x: number, y: number}[]>>({});
  const lastPoint = useRef<{x: number, y: number} | null>(null);
  const symmetryLastPoints = useRef<Record<string, {x: number, y: number} | null>>({});
  const motionPathPoints = useRef<{x: number, y: number}[]>([]);
  const canvasSnapshot = useRef<ImageData | null>(null);

  const dragStart = useRef<{x: number, y: number} | null>(null);
  const initialSelection = useRef<SelectionState | null>(null);
  const selectionMode = useRef<'create' | 'move' | 'resize-tl' | 'resize-tr' | 'resize-bl' | 'resize-br' | 'resize-l' | 'resize-r' | 'rotate' | 'anchor' | null>(null);
  const [isCreatingSelection, setIsCreatingSelection] = useState(false);

  const [textInput, setTextInput] = useState<{x: number, y: number, value: string, font?: string, color?: string, fontSize?: number} | null>(null);
  const textInputRef = useRef<HTMLInputElement>(null);

  const cancelStrokeAndRestoreCanvas = () => {
    isDrawing.current = false;
    isDrawingOnSelectionRef.current = false;
    pendingTapAction.current = null;
    drawStart.current = null;
    lastPoint.current = null;
    points.current = [];
    symmetryPathPoints.current = {};
    symmetryLastPoints.current = {};
    motionPathPoints.current = [];
    canvasSnapshot.current = null;
    setRulerHUD(null);
    if (quickRulerTimer.current) {
      clearTimeout(quickRulerTimer.current);
      quickRulerTimer.current = null;
    }
    isQuickRulerSnapped.current = false;

    if (preStrokeCanvasSnapshot.current && activeCanvasRef.current) {
      const ctx = activeCanvasRef.current.getContext('2d');
      if (ctx) {
        try {
          ctx.putImageData(preStrokeCanvasSnapshot.current, 0, 0);
        } catch (err) {
          console.warn('Could not restore pre-stroke canvas snapshot:', err);
        }
      }
    }
    if (preStrokeSelectionSnapshot.current && selectionCanvasRef.current) {
      const sCtx = selectionCanvasRef.current.getContext('2d');
      if (sCtx) {
        try {
          sCtx.putImageData(preStrokeSelectionSnapshot.current, 0, 0);
        } catch (err) {
          console.warn('Could not restore pre-stroke selection snapshot:', err);
        }
      }
    }

    if (selectionMode.current === 'create') {
      selectionMode.current = null;
      setIsCreatingSelection(false);
      lassoPoints.current = [];
      if (marqueeRef.current) {
        marqueeRef.current.style.width = '0px';
        marqueeRef.current.style.height = '0px';
      }
    }
  };

  useImperativeHandle(ref, () => ({
      resetView: () => {
          transform.current = { scale: 1, x: 0, y: 0, rotation: 0 };
          updateTransformStyle();
      },
      zoomIn: () => {
          transform.current.scale = Math.min(transform.current.scale * 1.2, 10);
          updateTransformStyle();
      },
      zoomOut: () => {
          transform.current.scale = Math.max(transform.current.scale / 1.2, 0.1);
          updateTransformStyle();
      },
      setPanX: (x: number) => {
          transform.current.x = x;
          updateTransformStyle();
      },
      setPanY: (y: number) => {
          transform.current.y = y;
          updateTransformStyle();
      }
  }));

  useEffect(() => {
      if (selection && selectionOverlayRef.current) {
          const s = selectionOverlayRef.current.style;
          s.left = `${selection.x}px`;
          s.top = `${selection.y}px`;
          s.width = `${selection.width}px`;
          s.height = `${selection.height}px`;
          s.transform = `rotate(${selection.rotation}deg) scale(${selection.scaleX}, ${selection.scaleY})`;
          latestSelectionState.current = selection;
          
          if (selectionCanvasRef.current) {
              const ctx = selectionCanvasRef.current.getContext('2d');
              if (ctx) {
                  const img = new Image();
                  img.onload = () => {
                      ctx.save();
                      ctx.globalCompositeOperation = 'source-over';
                      ctx.clearRect(0, 0, selection.width, selection.height);
                      ctx.drawImage(img, 0, 0, selection.width, selection.height);
                      ctx.restore();
                  };
                  img.onerror = (e) => {
                      console.error("Error loading selection image:", e);
                  };
                  img.src = selection.dataUrl;
              }
          }

          if (selection.maskUrl) {
              const mImg = new Image();
              mImg.onload = () => {
                  maskImageRef.current = mImg;
                  const mCanvas = document.createElement('canvas');
                  mCanvas.width = selection.width;
                  mCanvas.height = selection.height;
                  const mCtx = mCanvas.getContext('2d');
                  mCtx?.drawImage(mImg, 0, 0, selection.width, selection.height);
                  selectionMaskCanvasRef.current = mCanvas;
              };
              mImg.onerror = (e) => {
                  console.error("Error loading selection mask:", e);
              };
              mImg.src = selection.maskUrl;
          } else {
              maskImageRef.current = null;
              selectionMaskCanvasRef.current = null;
          }
      } else {
          maskImageRef.current = null;
          selectionMaskCanvasRef.current = null;
      }
  }, [selection]);

  useEffect(() => {
      if (textInput && textInputRef.current) {
          textInputRef.current.focus();
      }
  }, [textInput]);

  useEffect(() => {
    if (!currentFrame) return;
    const canvas = activeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    
    // Default smoothing settings
    ctx.imageSmoothingEnabled = brushType !== 'pixel';
    
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const layerData = currentFrame.layers?.[activeLayerId];
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // RESET CONTEXT STATE to prevent ghost transparency from previous tools
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    
    if (layerData) {
        const img = new Image();
        img.src = layerData;
        img.onload = () => {
            ctx.drawImage(img, 0, 0);
        };
    }
  }, [currentFrame?.id, activeLayerId, currentFrame?.layers, canvasWidth, canvasHeight, brushType, layers]);

  const [, forceUpdate] = useState({});
  const updateTransformStyle = () => {
    if (transformRef.current) {
      const { scale, x, y, rotation } = transform.current;
      transformRef.current.style.transform = `translate(${x}px, ${y}px) rotate(${rotation}deg) scale(${scale})`;
      
      // Update rendering mode for pixel art when zoomed in
      if (transformRef.current.style.imageRendering !== undefined) {
         transformRef.current.style.imageRendering = scale > 2 ? 'pixelated' : 'auto';
      }
      forceUpdate({});
    }
  };

  const getCanvasCoordinates = (clientX: number, clientY: number) => {
    // Advanced coordinate mapping that handles Rotation, Scale, and Translation
    if (!activeCanvasRef.current || !transformRef.current) return { x: 0, y: 0 };

    const { x: tX, y: tY, scale, rotation } = transform.current;
    
    // Get center of viewport/container (assuming full screen or filling parent)
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return { x: 0, y: 0 };
    
    const containerCx = containerRect.left + containerRect.width / 2;
    const containerCy = containerRect.top + containerRect.height / 2;

    // Adjust for pan translation
    const centerX = containerCx + tX;
    const centerY = containerCy + tY;

    // Delta from center
    const dx = clientX - centerX;
    const dy = clientY - centerY;

    // Rotate backwards to align with axis
    const rad = (-rotation * Math.PI) / 180;
    const rotatedX = dx * Math.cos(rad) - dy * Math.sin(rad);
    const rotatedY = dx * Math.sin(rad) + dy * Math.cos(rad);

    // Scale down
    const localX = rotatedX / scale;
    const localY = rotatedY / scale;

    // Offset to canvas origin (top-left)
    const finalX = localX + canvasWidth / 2;
    const finalY = localY + canvasHeight / 2;

    return { x: finalX, y: finalY };
  };

  const getDistance = (p1: {x:number, y:number}, p2: {x:number, y:number}) => {
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  };

  const getAngle = (p1: {x:number, y:number}, p2: {x:number, y:number}) => {
      return Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI);
  };

  const getCenter = (p1: {x:number, y:number}, p2: {x:number, y:number}) => {
    return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  };

  const commitText = () => {
      if (textInput && textInput.value.trim() !== '') {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (ctx) {
             const fontSize = textInput.fontSize || Math.max(12, strokeWidth);
             const font = textInput.font || textToolFont;
             const colorValue = textInput.color || color;
             // Use selected font family
             ctx.font = `bold ${fontSize}px ${font}`;
             const metrics = ctx.measureText(textInput.value);
             const width = Math.ceil(metrics.width);
             const height = Math.ceil(fontSize * 1.2);
             
             canvas.width = width;
             canvas.height = height;
             
             // Re-set font after resize
             ctx.font = `bold ${fontSize}px ${font}`;
             ctx.fillStyle = colorValue;
             ctx.textBaseline = 'top';
             ctx.fillText(textInput.value, 0, 0);

             onSelectionCreate({
                 x: textInput.x,
                 y: textInput.y - (fontSize * 0.2),
                 width,
                 height,
                 dataUrl: canvas.toDataURL(),
                 rotation: 0,
                 scaleX: 1,
                 scaleY: 1,
                 anchorX: width / 2,
                 anchorY: height / 2,
                 type: 'text',
                 textData: {
                     text: textInput.value,
                     font: font,
                     color: colorValue,
                     fontSize: fontSize
                 }
             });
          }
      }
      setTextInput(null);
  };

  const drawPixelLine = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
      const size = Math.floor(strokeWidth);
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = (x0 < x1) ? 1 : -1;
      const sy = (y0 < y1) ? 1 : -1;
      let err = dx - dy;

      ctx.fillStyle = color;

      let x = x0;
      let y = y0;

      while(true) {
          ctx.fillRect(Math.floor(x - size/2), Math.floor(y - size/2), size, size);

          if ((Math.abs(x - x1) < 1) && (Math.abs(y - y1) < 1)) break;
          const e2 = 2 * err;
          if (e2 > -dy) { err -= dy; x += sx; }
          if (e2 < dx) { err += dx; y += sy; }
      }
  };

  const setupBrush = (ctx: CanvasRenderingContext2D) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.globalCompositeOperation = 'source-over';
      ctx.setLineDash([]);
      
      if (tool === 'eraser') {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.lineWidth = strokeWidth;
          ctx.lineCap = 'round';
          ctx.globalAlpha = 1;
      } else if (tool === 'pen') {
          if (brushType === 'pen') {
              ctx.lineWidth = strokeWidth;
              ctx.lineCap = 'round';
              ctx.globalAlpha = 1;
          } else if (brushType === 'marker') {
              ctx.lineWidth = strokeWidth;
              ctx.lineCap = 'round';
              ctx.globalAlpha = 0.5;
          } else if (brushType === 'highlighter') {
              ctx.lineWidth = strokeWidth * 2;
              ctx.lineCap = 'square';
              ctx.globalAlpha = 0.3;
          } else if (brushType === 'spray') {
              ctx.globalAlpha = 1;
          } else if (brushType === 'pixel') {
              ctx.globalAlpha = 1;
              ctx.imageSmoothingEnabled = false;
          } else if (brushType === 'watercolor') {
              ctx.lineWidth = strokeWidth;
              ctx.lineCap = 'round';
              ctx.globalAlpha = 0.2;
          } else if (brushType === 'oil') {
              ctx.lineWidth = strokeWidth * 1.5;
              ctx.lineCap = 'round';
              ctx.globalAlpha = 0.8;
          } else if (brushType === 'calligraphy') {
              ctx.lineWidth = strokeWidth;
              ctx.lineCap = 'butt';
              ctx.globalAlpha = 1;
          }
      }
  };

  const calculateRulerTarget = (x0: number, y0: number, x1: number, y1: number, forceSnap?: boolean) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return { x: x1, y: y1, length: 0, angle: 0, isSnapped: false };

    let deg = Math.atan2(dy, dx) * (180 / Math.PI);
    if (deg < 0) deg += 360;

    const SNAP_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315, 360];
    let isSnapped = false;
    let finalAngle = deg;

    if (forceSnap) {
      const nearest = Math.round(deg / 45) * 45;
      finalAngle = (nearest % 360);
      isSnapped = true;
    } else {
      for (const snap of SNAP_ANGLES) {
        if (Math.abs(deg - snap) <= 6.5) {
          finalAngle = snap % 360;
          isSnapped = true;
          break;
        }
      }
    }

    const rad = (finalAngle * Math.PI) / 180;
    const snappedX = x0 + dist * Math.cos(rad);
    const snappedY = y0 + dist * Math.sin(rad);

    return {
      x: isSnapped ? Math.round(snappedX) : Math.round(x1),
      y: isSnapped ? Math.round(snappedY) : Math.round(y1),
      length: Math.round(dist),
      angle: Math.round(finalAngle),
      isSnapped
    };
  };

  const renderStraightRulerLine = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    activeTool: ToolType,
    activeBrush: BrushType,
    isSelection: boolean
  ) => {
    if (activeTool === 'eraser') {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (activeBrush === 'pixel') {
      drawPixelLine(ctx, x0, y0, x1, y1);
      return;
    }

    if (activeBrush === 'spray') {
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.floor(dist / 2));
      const density = Math.max(1, strokeWidth * 2);
      ctx.fillStyle = color;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = x0 + (x1 - x0) * t;
        const py = y0 + (y1 - y0) * t;
        for (let i = 0; i < density; i++) {
          const offsetX = (Math.random() - 0.5) * strokeWidth * 2;
          const offsetY = (Math.random() - 0.5) * strokeWidth * 2;
          if (offsetX * offsetX + offsetY * offsetY <= strokeWidth * strokeWidth) {
            ctx.fillRect(px + offsetX, py + offsetY, 1, 1);
          }
        }
      }
      return;
    }

    // Standard brushes (pen, marker, highlighter, watercolor, oil, calligraphy)
    ctx.save();
    setupBrush(ctx);
    if (isSelection) {
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  };

  const renderSymmetricRulerLines = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    activeTool: ToolType,
    activeBrush: BrushType
  ) => {
    renderStraightRulerLine(ctx, x0, y0, x1, y1, activeTool, activeBrush, isDrawingOnSelectionRef.current);
    if (symmetryMode !== 'none' && !isDrawingOnSelectionRef.current) {
      if (symmetryMode === 'horizontal') {
        renderStraightRulerLine(ctx, canvasWidth - x0, y0, canvasWidth - x1, y1, activeTool, activeBrush, false);
      } else if (symmetryMode === 'vertical') {
        renderStraightRulerLine(ctx, x0, canvasHeight - y0, x1, canvasHeight - y1, activeTool, activeBrush, false);
      }
    }
  };

  const pickColor = (x: number, y: number) => {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvasWidth;
    tempCanvas.height = canvasHeight;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return;

    // Draw background color/gradient
    if (background.type === 'color' && background.color !== 'transparent') {
      tempCtx.fillStyle = background.color;
      tempCtx.fillRect(0, 0, canvasWidth, canvasHeight);
    } else if (background.type === 'gradient3' && background.gradientColors) {
      const grad = tempCtx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
      background.gradientColors.forEach((c, i) => grad.addColorStop(i / 2, c));
      tempCtx.fillStyle = grad;
      tempCtx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    // Draw layers and images from the DOM to get the composite view
    if (transformRef.current) {
      const children = Array.from(transformRef.current.children);
      children.forEach(child => {
        if (child instanceof HTMLImageElement && child.offsetParent !== null) {
          try {
            tempCtx.drawImage(child, 0, 0, canvasWidth, canvasHeight);
          } catch (e) {
            console.warn('Could not draw image to eyedropper canvas:', e);
          }
        } else if (child instanceof HTMLCanvasElement && child.offsetParent !== null) {
          try {
            tempCtx.drawImage(child, 0, 0);
          } catch (e) {
            console.warn('Could not draw canvas to eyedropper canvas:', e);
          }
        }
      });
    }

    try {
      const pixel = tempCtx.getImageData(Math.max(0, Math.min(canvasWidth - 1, Math.floor(x))), Math.max(0, Math.min(canvasHeight - 1, Math.floor(y))), 1, 1).data;
      // Only pick if not fully transparent, or if it's the background
      const r = pixel[0].toString(16).padStart(2, '0');
      const g = pixel[1].toString(16).padStart(2, '0');
      const b = pixel[2].toString(16).padStart(2, '0');
      onColorPick(`#${r}${g}${b}`);
    } catch (e) {
      console.error('Eyedropper failed:', e);
    }
  };

  const handleCommitSelectionAction = (e?: React.SyntheticEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (latestSelectionState.current) {
      onSelectionUpdate(latestSelectionState.current);
      onSelectionCommit(latestSelectionState.current);
    } else {
      onSelectionCommit();
    }
  };

  const handleDeleteSelectionAction = (e?: React.SyntheticEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    onSelectionDelete();
  };

  const handleUnselectAllGapsAction = (e?: React.SyntheticEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!selection) return;
    const ctx = activeCanvasRef.current?.getContext('2d');
    if (ctx && selectionCanvasRef.current) {
      ctx.drawImage(selectionCanvasRef.current, selection.x, selection.y);
      saveCanvas();
    }
    selectionMaskCanvasRef.current = null;
    maskImageRef.current = null;
    onSelectionUpdate(null);
  };

  const handleMakeSymbolSelectionAction = (e?: React.SyntheticEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (latestSelectionState.current) {
      onSelectionUpdate(latestSelectionState.current);
      if (onSelectionMakeSymbol) {
        onSelectionMakeSymbol(latestSelectionState.current);
      }
    } else if (onSelectionMakeSymbol) {
      onSelectionMakeSymbol();
    }
  };

  const handleSelectionOpacityChange = (newOpacity: number) => {
    if (!selection) return;
    if (selectionCanvasRef.current) {
      selectionCanvasRef.current.style.opacity = String(newOpacity);
    }
    const updated = { ...selection, opacity: newOpacity };
    latestSelectionState.current = updated;
    onSelectionUpdate(updated);
  };

  const handleSelectionRotationChange = (newRotation: number) => {
    if (!selection) return;
    const normalized = ((Math.round(newRotation) % 360) + 360) % 360;
    if (selectionOverlayRef.current) {
      selectionOverlayRef.current.style.transform = `rotate(${normalized}deg) scale(${selection.scaleX}, ${selection.scaleY})`;
      selectionOverlayRef.current.style.transformOrigin = `${selection.anchorX ?? selection.width / 2}px ${selection.anchorY ?? selection.height / 2}px`;
    }
    const updated = { ...selection, rotation: normalized };
    latestSelectionState.current = updated;
    onSelectionUpdate(updated);
  };

  const handleRotate90SelectionAction = () => {
    if (!selection) return;
    const nextRot = ((Math.round((selection.rotation || 0) + 90) % 360) + 360) % 360;
    handleSelectionRotationChange(nextRot);
  };

  const wandFileInputRef = useRef<HTMLInputElement>(null);

  const applyPastedImageToWandGap = async (imgDataUrl: string) => {
    if (!selection) return;
    const updated = await pasteImageIntoWandSelection(
      selection,
      imgDataUrl,
      selectionMaskCanvasRef.current
    );
    if (selectionCanvasRef.current) {
      selectionCanvasRef.current.width = updated.width;
      selectionCanvasRef.current.height = updated.height;
      const sc = selectionCanvasRef.current.getContext('2d');
      if (sc) {
        const pImg = new Image();
        pImg.onload = () => {
          sc.clearRect(0, 0, updated.width, updated.height);
          sc.drawImage(pImg, 0, 0);
        };
        pImg.src = updated.dataUrl;
      }
    }
    latestSelectionState.current = updated;
    onSelectionUpdate(updated);
  };

  const handlePasteIntoWandGapAction = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find(t => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const reader = new FileReader();
            reader.onload = async (ev) => {
              const dataUrl = ev.target?.result as string;
              if (dataUrl) {
                await applyPastedImageToWandGap(dataUrl);
              }
            };
            reader.readAsDataURL(blob);
            return;
          }
        }
      }
    } catch (e) {
      console.warn("Clipboard read not available, falling back to file picker:", e);
    }
    wandFileInputRef.current?.click();
  };

  const handleWandFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const dataUrl = ev.target?.result as string;
        if (dataUrl) {
          await applyPastedImageToWandGap(dataUrl);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isPlaying || !currentFrame) return;

    // Ignore interactive UI elements (buttons, inputs, sliders, dialogs)
    if ((e.target as HTMLElement).closest('button, input, select, textarea, [data-interactive="true"]')) {
        return;
    }
    
    // Prevent default browser behavior for touch to ensure multi-touch works correctly in WebViews
    if (e.pointerType === 'touch') {
        // Only prevent default if we're not interacting with UI elements
        const target = e.target as HTMLElement;
        if (target === activeCanvasRef.current || target === containerRef.current) {
            e.preventDefault(); 
        }
    }
    
    try {
        e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
        // Ignore pointer capture errors
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (e.button === 2) { 
        gestureLocked.current = true;
        isGesture.current = true;
        cancelStrokeAndRestoreCanvas();
        lastPanPoint.current = { x: e.clientX, y: e.clientY };
        return;
    }
    
    if (pointers.current.size >= 2 || gestureLocked.current) { 
        gestureLocked.current = true;
        isGesture.current = true;
        cancelStrokeAndRestoreCanvas();
        selectionMode.current = null;
        if (textInput) commitText();

        const points = Array.from(pointers.current.values()) as { x: number; y: number }[];
        if (points.length >= 2) {
            initialPinchDistance.current = getDistance(points[0], points[1]);
            initialAngle.current = getAngle(points[0], points[1]);
            startRotation.current = transform.current.rotation;
            lastPanPoint.current = getCenter(points[0], points[1]);
        }
        return;
    }

    isGesture.current = false;
    hasMoved.current = false;
    const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);
    const activeLayer = layers.find(l => l.id === activeLayerId);

    const folderMap = new Map(layerFolders.map(f => [f.id, f]));
    const parentFolder = activeLayer?.folderId ? folderMap.get(activeLayer.folderId) : undefined;
    const isLayerLocked = activeLayer?.isLocked || (parentFolder?.isLocked ?? false);
    const isLayerVisible = (activeLayer?.isVisible ?? true) && (parentFolder?.isVisible ?? true);

    if (isLayerLocked || !isLayerVisible) {
        isDrawing.current = false;
        return;
    }

    // Capture pre-stroke snapshot for non-destructive rollback if a second finger joins to zoom
    if (activeCanvasRef.current) {
        const ctx = activeCanvasRef.current.getContext('2d');
        if (ctx) {
            try {
                preStrokeCanvasSnapshot.current = ctx.getImageData(0, 0, activeCanvasRef.current.width, activeCanvasRef.current.height);
            } catch {
                preStrokeCanvasSnapshot.current = null;
            }
        }
    }
    if (selectionCanvasRef.current) {
        const sCtx = selectionCanvasRef.current.getContext('2d');
        if (sCtx) {
            try {
                preStrokeSelectionSnapshot.current = sCtx.getImageData(0, 0, selectionCanvasRef.current.width, selectionCanvasRef.current.height);
            } catch {
                preStrokeSelectionSnapshot.current = null;
            }
        }
    }

    if (tool === 'text') {
        if (textInput) {
            commitText();
            return;
        }
        if (selection) onSelectionCommit();
        setTextInput({ x, y, value: '' });
        isDrawing.current = false;
        return;
    }

    if (tool === 'select' || tool === 'lasso') {
        const isClickNearSelection = () => {
            if (!selection) return false;
            const margin = 60;
            return (
                x >= selection.x - margin &&
                x <= selection.x + selection.width + margin &&
                y >= selection.y - margin &&
                y <= selection.y + selection.height + margin
            );
        };

        if (selection && !isClickNearSelection()) {
            const isInsideCanvas = x >= 0 && x <= canvasWidth && y >= 0 && y <= canvasHeight;
            if (isInsideCanvas) {
                onSelectionCommit();
            }
        }
        
        selectionMode.current = 'create';
        dragStart.current = { x, y };
        if (tool === 'lasso') {
            lassoPoints.current = [{ x, y }];
        }
        setIsCreatingSelection(true);
        isDrawing.current = false;
        return;
    }

    const mapToSelection = (px: number, py: number) => {
        if (!selection) return { x: px, y: py };
        const anchorX = selection.anchorX ?? selection.width / 2;
        const anchorY = selection.anchorY ?? selection.height / 2;
        const dx = px - (selection.x + anchorX);
        const dy = py - (selection.y + anchorY);
        const rad = (-selection.rotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        let sx = dx * cos - dy * sin;
        let sy = dx * sin + dy * cos;
        sx /= selection.scaleX;
        sy /= selection.scaleY;
        sx += anchorX;
        sy += anchorY;
        return { x: sx, y: sy };
    };

    const mappedCoords = mapToSelection(x, y);
    let mx = mappedCoords.x;
    let my = mappedCoords.y;

    const isActuallyDrawingOnSelection = selection && (mx >= 0 && mx <= selection.width && my >= 0 && my <= selection.height) && tool !== 'motionPath';
    isDrawingOnSelectionRef.current = !!isActuallyDrawingOnSelection;
    
    const drawX = isActuallyDrawingOnSelection ? mx : x;
    const drawY = isActuallyDrawingOnSelection ? my : y;

    // Postpone tap actions (eyedropper, wand, fill) to pointerup so multi-touch zoom doesn't trigger them accidentally
    if (tool === 'eyedropper' || tool === 'wand' || tool === 'fill') {
        pendingTapAction.current = { tool, x, y, mx, my };
        isDrawing.current = false;
        drawStart.current = { x, y };
        return;
    }

    const ctx = isActuallyDrawingOnSelection ? selectionCanvasRef.current?.getContext('2d') : activeCanvasRef.current?.getContext('2d');
    if (!ctx) return;

    if (tool === 'motionPath') {
        motionPathPoints.current = [{ x, y }];
        isDrawing.current = true;
        const activeCtx = activeCanvasRef.current?.getContext('2d');
        if (activeCtx) {
            canvasSnapshot.current = activeCtx.getImageData(0, 0, activeCtx.canvas.width, activeCtx.canvas.height);
            setupBrush(activeCtx);
            activeCtx.strokeStyle = 'rgba(255, 0, 0, 0.5)'; // Distinct color for motion path
            activeCtx.lineWidth = 2;
            activeCtx.setLineDash([5, 5]);
            activeCtx.beginPath();
            activeCtx.moveTo(x, y);
        }
        return;
    }

    isDrawing.current = true;
    
    // Check if Shift-connecting to previous stroke endpoint for consecutive straight lines
    const canConnectRuler = (isRulerMode || e.shiftKey) && lastRulerPoint.current && e.shiftKey && !isActuallyDrawingOnSelection && (tool === 'pen' || tool === 'eraser');
    const startPointX = canConnectRuler && lastRulerPoint.current ? lastRulerPoint.current.x : drawX;
    const startPointY = canConnectRuler && lastRulerPoint.current ? lastRulerPoint.current.y : drawY;

    drawStart.current = { x: startPointX, y: startPointY };
    lastPoint.current = { x: drawX, y: drawY };
    points.current = [{ x: drawX, y: drawY }];

    // Always capture snapshot so ruler mode or quick snap can restore pristine canvas without artifacts
    canvasSnapshot.current = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);

    // Initialize symmetry points
    symmetryLastPoints.current = {};
    symmetryPathPoints.current = {};
    if (symmetryMode !== 'none' && !isActuallyDrawingOnSelection) {
        if (symmetryMode === 'horizontal') {
            symmetryLastPoints.current['h'] = { x: canvasWidth - startPointX, y: startPointY };
            symmetryPathPoints.current['h'] = [{ x: canvasWidth - startPointX, y: startPointY }];
        } else if (symmetryMode === 'vertical') {
            symmetryLastPoints.current['v'] = { x: startPointX, y: canvasHeight - startPointY };
            symmetryPathPoints.current['v'] = [{ x: startPointX, y: canvasHeight - startPointY }];
        }
    }

    // Initialize quick-hold snap timer
    isQuickRulerSnapped.current = false;
    holdStartPoint.current = { x: drawX, y: drawY };
    if (quickRulerTimer.current) {
        clearTimeout(quickRulerTimer.current);
        quickRulerTimer.current = null;
    }
    if ((tool === 'pen' || tool === 'eraser') && !isRulerMode && !e.shiftKey) {
        quickRulerTimer.current = setTimeout(() => {
            if (isDrawing.current && (tool === 'pen' || tool === 'eraser')) {
                isQuickRulerSnapped.current = true;
                const activeContext = isDrawingOnSelectionRef.current ? selectionCanvasRef.current?.getContext('2d') : activeCanvasRef.current?.getContext('2d');
                if (activeContext && canvasSnapshot.current && drawStart.current) {
                    activeContext.putImageData(canvasSnapshot.current, 0, 0);
                    const { x: snapX, y: snapY, length, angle, isSnapped } = calculateRulerTarget(drawStart.current.x, drawStart.current.y, drawX, drawY, false);
                    renderSymmetricRulerLines(activeContext, drawStart.current.x, drawStart.current.y, snapX, snapY, tool, brushType);
                    setRulerHUD({
                        startX: drawStart.current.x,
                        startY: drawStart.current.y,
                        currentX: snapX,
                        currentY: snapY,
                        length,
                        angle,
                        isSnapped
                    });
                }
            }
        }, 420);
    }

    if (tool !== 'shape') {
        setupBrush(ctx);
        if (tool === 'eraser' && isDrawingOnSelectionRef.current) {
            ctx.globalCompositeOperation = 'destination-out';
        } else if (isDrawingOnSelectionRef.current) {
            ctx.globalCompositeOperation = 'source-over';
        }
        
        if (brushType === 'pixel' && tool === 'pen') {
        } else if (brushType !== 'spray') {
            ctx.beginPath();
            ctx.moveTo(mx, my);
        }
    }
  };

  const handleSelectionPointerDown = (e: React.PointerEvent) => {
      if (tool !== 'select') {
          return; // Let it bubble up to draw or wand
      }
      // If clicking directly on a button or interactive child, do not capture pointer or start move
      if ((e.target as HTMLElement).closest('button, input, select, textarea, [data-interactive="true"]')) {
          return;
      }
      e.stopPropagation();
      if (e.button === 2) return;
      try {
          e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
          // Ignore capture error
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      
      if (pointers.current.size >= 2 || gestureLocked.current) {
          gestureLocked.current = true;
          isGesture.current = true;
          selectionMode.current = null;
          cancelStrokeAndRestoreCanvas();
          const points = Array.from(pointers.current.values()) as { x: number; y: number }[];
          if (points.length >= 2) {
              initialPinchDistance.current = getDistance(points[0], points[1]);
              initialAngle.current = getAngle(points[0], points[1]);
              startRotation.current = transform.current.rotation;
              lastPanPoint.current = getCenter(points[0], points[1]);
          }
          return;
      }

      const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);
      selectionMode.current = 'move';
      dragStart.current = { x, y };
      initialSelection.current = selection ? { ...selection } : null;
      latestSelectionState.current = selection ? { ...selection } : null;
  };

  const handleResizePointerDown = (e: React.PointerEvent, type: 'resize-tl' | 'resize-tr' | 'resize-bl' | 'resize-br' | 'resize-l' | 'resize-r') => {
      e.stopPropagation();
      if (e.button === 2) return;
      try {
          e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
          // Ignore capture error
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.current.size >= 2 || gestureLocked.current) {
          gestureLocked.current = true;
          isGesture.current = true;
          selectionMode.current = null;
          cancelStrokeAndRestoreCanvas();
          const points = Array.from(pointers.current.values()) as { x: number; y: number }[];
          if (points.length >= 2) {
              initialPinchDistance.current = getDistance(points[0], points[1]);
              initialAngle.current = getAngle(points[0], points[1]);
              startRotation.current = transform.current.rotation;
              lastPanPoint.current = getCenter(points[0], points[1]);
          }
          return;
      }

      const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);
      selectionMode.current = type;
      dragStart.current = { x, y };
      initialSelection.current = selection ? { ...selection } : null;
      latestSelectionState.current = selection ? { ...selection } : null;
  };

  const handleRotatePointerDown = (e: React.PointerEvent) => {
      e.stopPropagation();
      if (e.button === 2) return;
      try {
          e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
          // Ignore capture error
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.current.size >= 2 || gestureLocked.current) {
          gestureLocked.current = true;
          isGesture.current = true;
          selectionMode.current = null;
          cancelStrokeAndRestoreCanvas();
          const points = Array.from(pointers.current.values()) as { x: number; y: number }[];
          if (points.length >= 2) {
              initialPinchDistance.current = getDistance(points[0], points[1]);
              initialAngle.current = getAngle(points[0], points[1]);
              startRotation.current = transform.current.rotation;
              lastPanPoint.current = getCenter(points[0], points[1]);
          }
          return;
      }

      selectionMode.current = 'rotate';
      initialSelection.current = selection ? { ...selection } : null;
      latestSelectionState.current = selection ? { ...selection } : null;
  };

  const handleAnchorPointerDown = (e: React.PointerEvent) => {
      e.stopPropagation();
      if (e.button === 2) return;

      // Double click to reset anchor to center
      if (e.detail === 2 && selection) {
          const newAnchorX = selection.width / 2;
          const newAnchorY = selection.height / 2;
          
          // Adjust x and y to keep the selection visually in the same place
          const theta = (selection.rotation * Math.PI) / 180;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          
          const dA_x = (selection.anchorX ?? selection.width / 2) - newAnchorX;
          const dA_y = (selection.anchorY ?? selection.height / 2) - newAnchorY;
          
          const newX = selection.x + dA_x - selection.scaleX * dA_x * cosT + selection.scaleY * dA_y * sinT;
          const newY = selection.y + dA_y - selection.scaleX * dA_x * sinT - selection.scaleY * dA_y * cosT;

          const newState = {
              ...selection,
              x: newX,
              y: newY,
              anchorX: newAnchorX,
              anchorY: newAnchorY
          };
          
          latestSelectionState.current = newState;
          onSelectionUpdate(newState);
          return;
      }

      try {
          containerRef.current?.setPointerCapture(e.pointerId);
      } catch {
          // Ignore capture error
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.current.size >= 2 || gestureLocked.current) {
          gestureLocked.current = true;
          isGesture.current = true;
          selectionMode.current = null;
          cancelStrokeAndRestoreCanvas();
          const points = Array.from(pointers.current.values()) as { x: number; y: number }[];
          if (points.length >= 2) {
              initialPinchDistance.current = getDistance(points[0], points[1]);
              initialAngle.current = getAngle(points[0], points[1]);
              startRotation.current = transform.current.rotation;
              lastPanPoint.current = getCenter(points[0], points[1]);
          }
          return;
      }

      selectionMode.current = 'anchor';
      initialSelection.current = selection ? { ...selection } : null;
      latestSelectionState.current = selection ? { ...selection } : null;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPlaying) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (e.pointerType === 'touch' && (pointers.current.size >= 2 || gestureLocked.current)) {
        e.preventDefault();
    }

    // Safety net: when 2 or more fingers are detected during movement, cancel any drawn marks and enter zoom/pan gesture
    if (pointers.current.size >= 2 || gestureLocked.current) {
        if (!isGesture.current) {
            gestureLocked.current = true;
            isGesture.current = true;
            cancelStrokeAndRestoreCanvas();
            const points = Array.from(pointers.current.values()) as { x: number; y: number }[];
            if (points.length >= 2) {
                initialPinchDistance.current = getDistance(points[0], points[1]);
                initialAngle.current = getAngle(points[0], points[1]);
                startRotation.current = transform.current.rotation;
                lastPanPoint.current = getCenter(points[0], points[1]);
            }
        }
    }

    if (isGesture.current || gestureLocked.current) {
        if (e.pointerType === 'mouse' && e.buttons === 2) {
            if (lastPanPoint.current) {
                const dx = e.clientX - lastPanPoint.current.x;
                const dy = e.clientY - lastPanPoint.current.y;
                transform.current.x += dx;
                transform.current.y += dy;
                updateTransformStyle();
                lastPanPoint.current = { x: e.clientX, y: e.clientY };
            }
            return;
        } else if (pointers.current.size >= 2) {
            const points = Array.from(pointers.current.values()) as { x: number; y: number }[];
            const newDistance = getDistance(points[0], points[1]);
            const newCenter = getCenter(points[0], points[1]);
            const newAngle = getAngle(points[0], points[1]);

            if (initialPinchDistance.current && lastPanPoint.current && initialAngle.current !== null) {
                const zoomFactor = newDistance / initialPinchDistance.current;
                const newScale = Math.min(Math.max(transform.current.scale * zoomFactor, 0.1), 10);
                
                const dx = newCenter.x - lastPanPoint.current.x;
                const dy = newCenter.y - lastPanPoint.current.y;

                // Rotation calculation
                const angleDelta = newAngle - initialAngle.current;
                
                transform.current.scale = newScale;
                transform.current.x += dx;
                transform.current.y += dy;
                transform.current.rotation = startRotation.current + angleDelta;
                
                updateTransformStyle();
                
                initialPinchDistance.current = newDistance;
                // We keep initialAngle constant to avoid drift/jitter, but update center
                lastPanPoint.current = newCenter;
            }
            return;
        }
        return;
    }

    const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);

    if (drawStart.current) {
        const dist = getDistance(drawStart.current, { x, y });
        if (dist > 2) {
            hasMoved.current = true;
            if (pendingTapAction.current && dist > 8) {
                // Dragged significantly while on a tap tool - cancel pending tap
                pendingTapAction.current = null;
            }
        }
    }

    if (selectionMode.current) {
        const init = initialSelection.current;
        if (selectionMode.current === 'create' && dragStart.current) {
            if (tool === 'select' && marqueeRef.current) {
                const startX = dragStart.current.x;
                const startY = dragStart.current.y;
                const width = Math.abs(x - startX);
                const height = Math.abs(y - startY);
                const left = Math.min(x, startX);
                const top = Math.min(y, startY);
                const s = marqueeRef.current.style;
                s.left = `${left}px`;
                s.top = `${top}px`;
                s.width = `${width}px`;
                s.height = `${height}px`;
            } else if (tool === 'lasso') {
                lassoPoints.current = [...lassoPoints.current, { x, y }];
                forceUpdate({});
            }
        } else if (selectionMode.current === 'rotate' && init) {
            const anchorX = init.x + (init.anchorX ?? init.width / 2);
            const anchorY = init.y + (init.anchorY ?? init.height / 2);
            // Calculate angle from anchor to pointer
            const angle = Math.atan2(y - anchorY, x - anchorX) * (180 / Math.PI);
            // Since the handle is at the top, add 90 degrees to align
            const newRotation = ((Math.round(angle + 90) % 360) + 360) % 360;
            
            if (selectionOverlayRef.current) {
                selectionOverlayRef.current.style.transform = `rotate(${newRotation}deg) scale(${init.scaleX}, ${init.scaleY})`;
                selectionOverlayRef.current.style.transformOrigin = `${init.anchorX ?? init.width / 2}px ${init.anchorY ?? init.height / 2}px`;
            }
            latestSelectionState.current = { ...init, rotation: newRotation };
        } else if (selectionMode.current === 'anchor' && init) {
            const currentAnchorX = init.anchorX ?? init.width / 2;
            const currentAnchorY = init.anchorY ?? init.height / 2;
            
            // Center of rotation in canvas space is the current anchor position (init.x, init.y)
            const cx = init.x;
            const cy = init.y;
            
            // Vector from center to pointer
            const dx = x - cx;
            const dy = y - cy;
            
            // Rotate back to local space
            const rad = (init.rotation * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            
            const localDX = (dx * cos + dy * sin) / init.scaleX;
            const localDY = (-dx * sin + dy * cos) / init.scaleY;
            
            // New anchor position in local space
            const localX = currentAnchorX + localDX;
            const localY = currentAnchorY + localDY;
            
            let newAnchorX = localX;
            let newAnchorY = localY;

            // Snapping to center and corners
            const snapThreshold = 10;
            const targets = [
                { x: 0, y: 0 }, { x: init.width / 2, y: 0 }, { x: init.width, y: 0 },
                { x: 0, y: init.height / 2 }, { x: init.width / 2, y: init.height / 2 }, { x: init.width, y: init.height / 2 },
                { x: 0, y: init.height }, { x: init.width / 2, y: init.height }, { x: init.width, y: init.height }
            ];

            for (const target of targets) {
                if (Math.abs(localX - target.x) < snapThreshold && Math.abs(localY - target.y) < snapThreshold) {
                    newAnchorX = target.x;
                    newAnchorY = target.y;
                    break;
                }
            }
            
            // Adjust x and y to keep the selection visually in the same place
            const theta = (init.rotation * Math.PI) / 180;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            
            const dA_x = (init.anchorX ?? init.width / 2) - newAnchorX;
            const dA_y = (init.anchorY ?? init.height / 2) - newAnchorY;
            
            const newX = init.x + dA_x - init.scaleX * dA_x * cosT + init.scaleY * dA_y * sinT;
            const newY = init.y + dA_y - init.scaleX * dA_x * sinT - init.scaleY * dA_y * cosT;
            
            if (selectionOverlayRef.current) {
                selectionOverlayRef.current.style.left = `${newX}px`;
                selectionOverlayRef.current.style.top = `${newY}px`;
                selectionOverlayRef.current.style.transformOrigin = `${newAnchorX}px ${newAnchorY}px`;
            }
            
            if (anchorPointRef.current) {
                anchorPointRef.current.style.left = `${newAnchorX}px`;
                anchorPointRef.current.style.top = `${newAnchorY}px`;
            }
            
            latestSelectionState.current = { 
                ...init, 
                x: newX, 
                y: newY, 
                anchorX: newAnchorX, 
                anchorY: newAnchorY 
            };
        } else if (dragStart.current && init) {
            const dx = x - dragStart.current.x;
            const dy = y - dragStart.current.y;
            let newW = init.width, newH = init.height, newX = init.x, newY = init.y;

            if (selectionMode.current === 'move') {
                newX = init.x + dx;
                newY = init.y + dy;
            } else if (selectionMode.current.startsWith('resize')) {
                 const rad = (-init.rotation * Math.PI) / 180;
                 const cos = Math.cos(rad);
                 const sin = Math.sin(rad);
                 let ldx = (dx * cos - dy * sin);
                 let ldy = (dx * sin + dy * cos);

                 ldx /= init.scaleX;
                 ldy /= init.scaleY;

                 let handle = selectionMode.current;
                 if (init.scaleX < 0) {
                    if (handle === 'resize-tl') handle = 'resize-tr';
                    else if (handle === 'resize-tr') handle = 'resize-tl';
                    else if (handle === 'resize-bl') handle = 'resize-br';
                    else if (handle === 'resize-br') handle = 'resize-bl';
                    else if (handle === 'resize-l') handle = 'resize-r';
                    else if (handle === 'resize-r') handle = 'resize-l';
                 }
                 if (init.scaleY < 0) {
                    if (handle === 'resize-tl') handle = 'resize-bl';
                    else if (handle === 'resize-tr') handle = 'resize-br';
                    else if (handle === 'resize-bl') handle = 'resize-tl';
                    else if (handle === 'resize-br') handle = 'resize-tr';
                 }

                 let deltaLeft = 0, deltaRight = 0, deltaTop = 0, deltaBottom = 0;

                 if (handle === 'resize-br') { deltaRight = ldx; deltaBottom = ldy; }
                 else if (handle === 'resize-bl') { deltaLeft = ldx; deltaBottom = ldy; }
                 else if (handle === 'resize-tr') { deltaRight = ldx; deltaTop = ldy; }
                 else if (handle === 'resize-tl') { deltaLeft = ldx; deltaTop = ldy; }
                 else if (handle === 'resize-l') { deltaLeft = ldx; }
                 else if (handle === 'resize-r') { deltaRight = ldx; }

                 newW = init.width - deltaLeft + deltaRight;
                 newH = init.height - deltaTop + deltaBottom;

                 if (newW < 5) {
                     if (handle.includes('l')) { deltaLeft = init.width - 5 + deltaRight; }
                     else { deltaRight = 5 - init.width + deltaLeft; }
                     newW = 5;
                 }
                 if (newH < 5) {
                     if (handle.includes('t')) { deltaTop = init.height - 5 + deltaBottom; }
                     else { deltaBottom = 5 - init.height + deltaTop; }
                     newH = 5;
                 }

                 const dcx = (deltaLeft + deltaRight) / 2;
                 const dcy = (deltaTop + deltaBottom) / 2;

                 const scaledDcx = dcx * init.scaleX;
                 const scaledDcy = dcy * init.scaleY;

                 const radPos = (init.rotation * Math.PI) / 180;
                 const cosPos = Math.cos(radPos);
                 const sinPos = Math.sin(radPos);

                 const gdcx = scaledDcx * cosPos - scaledDcy * sinPos;
                 const gdcy = scaledDcx * sinPos + scaledDcy * cosPos;

                 const oldCenterX = init.x + init.width / 2;
                 const oldCenterY = init.y + init.height / 2;

                 const newCenterX = oldCenterX + gdcx;
                 const newCenterY = oldCenterY + gdcy;

                 newX = newCenterX - newW / 2;
                 newY = newCenterY - newH / 2;
            }

            const newAnchorX = ((init.anchorX ?? init.width / 2) / init.width) * newW;
            const newAnchorY = ((init.anchorY ?? init.height / 2) / init.height) * newH;

            if (selectionOverlayRef.current) {
                const s = selectionOverlayRef.current.style;
                s.left = `${newX}px`;
                s.top = `${newY}px`;
                s.width = `${newW}px`;
                s.height = `${newH}px`;
                s.transformOrigin = `${newAnchorX}px ${newAnchorY}px`;
            }
            
            latestSelectionState.current = { 
                ...init, 
                x: newX, 
                y: newY, 
                width: newW, 
                height: newH,
                anchorX: newAnchorX,
                anchorY: newAnchorY
            };
        }
    }
    
    if (isDrawing.current) {
        if (tool === 'eyedropper') {
            pickColor(x, y);
            return;
        }

        const mapToSelection = (px: number, py: number) => {
            if (!selection) return { x: px, y: py };
            const anchorX = selection.anchorX ?? selection.width / 2;
            const anchorY = selection.anchorY ?? selection.height / 2;
            const dx = px - (selection.x + anchorX);
            const dy = py - (selection.y + anchorY);
            const rad = (-selection.rotation * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            let sx = dx * cos - dy * sin;
            let sy = dx * sin + dy * cos;
            sx /= selection.scaleX;
            sy /= selection.scaleY;
            sx += anchorX;
            sy += anchorY;
            return { x: sx, y: sy };
        };

        const mappedCoords = mapToSelection(x, y);
        const mx = mappedCoords.x;
        const my = mappedCoords.y;

        const drawX = isDrawingOnSelectionRef.current ? mx : x;
        const drawY = isDrawingOnSelectionRef.current ? my : y;

        const ctx = isDrawingOnSelectionRef.current ? selectionCanvasRef.current?.getContext('2d') : activeCanvasRef.current?.getContext('2d');
        if (!ctx) return;

        if (tool === 'shape' && drawStart.current && canvasSnapshot.current) {
            ctx.putImageData(canvasSnapshot.current, 0, 0);
            const startX = drawStart.current.x;
            const startY = drawStart.current.y;
            const w = drawX - startX;
            const h = drawY - startY;

            ctx.beginPath();
            ctx.lineWidth = strokeWidth;
            ctx.strokeStyle = color;
            ctx.setLineDash([]);
            if (selection) {
                ctx.globalCompositeOperation = 'source-over';
            } else {
                ctx.globalCompositeOperation = 'source-over';
            }
            if (shapeType === 'rectangle') ctx.rect(startX, startY, w, h);
            else if (shapeType === 'circle') {
                const cx = startX + w / 2;
                const cy = startY + h / 2;
                ctx.ellipse(cx, cy, Math.abs(w / 2), Math.abs(h / 2), 0, 0, 2 * Math.PI);
            } else if (shapeType === 'half-circle') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const baseY = minY + absH;
                ctx.moveTo(minX, baseY);
                ctx.ellipse(cx, baseY, absW / 2, absH, 0, Math.PI, 0, false);
                ctx.closePath();
            } else if (shapeType === 'line') {
                ctx.moveTo(startX, startY);
                ctx.lineTo(drawX, drawY);
            } else if (shapeType === 'triangle') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                ctx.moveTo(minX + absW / 2, minY);
                ctx.lineTo(minX + absW, minY + absH);
                ctx.lineTo(minX, minY + absH);
                ctx.closePath();
            } else if (shapeType === 'diamond') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const cy = minY + absH / 2;
                ctx.moveTo(cx, minY);
                ctx.lineTo(minX + absW, cy);
                ctx.lineTo(cx, minY + absH);
                ctx.lineTo(minX, cy);
                ctx.closePath();
            } else if (shapeType === 'pentagon') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const cy = minY + absH / 2;
                const rx = absW / 2;
                const ry = absH / 2;
                for (let i = 0; i < 5; i++) {
                    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                    const x = cx + rx * Math.cos(angle);
                    const y = cy + ry * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
            } else if (shapeType === 'hexagon') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const cy = minY + absH / 2;
                const rx = absW / 2;
                const ry = absH / 2;
                for (let i = 0; i < 6; i++) {
                    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 6;
                    const x = cx + rx * Math.cos(angle);
                    const y = cy + ry * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
            } else if (shapeType === 'octagon') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const cy = minY + absH / 2;
                const rx = absW / 2;
                const ry = absH / 2;
                for (let i = 0; i < 8; i++) {
                    const angle = -Math.PI / 8 + (i * 2 * Math.PI) / 8;
                    const x = cx + rx * Math.cos(angle);
                    const y = cy + ry * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
            } else if (shapeType === 'star') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const cy = minY + absH / 2;
                const rx = absW / 2;
                const ry = absH / 2;
                const innerRx = rx / 2;
                const innerRy = ry / 2;
                const spikes = 5;
                let rot = -Math.PI / 2;
                const step = Math.PI / spikes;
                ctx.moveTo(cx + Math.cos(rot) * rx, cy + Math.sin(rot) * ry);
                for (let i = 0; i < spikes; i++) {
                    let x = cx + Math.cos(rot) * rx;
                    let y = cy + Math.sin(rot) * ry;
                    ctx.lineTo(x, y);
                    rot += step;
                    x = cx + Math.cos(rot) * innerRx;
                    y = cy + Math.sin(rot) * innerRy;
                    ctx.lineTo(x, y);
                    rot += step;
                }
                ctx.closePath();
            } else if (shapeType === 'heart') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const cy = minY + absH / 2;
                const topCurveHeight = absH * 0.3;
                ctx.moveTo(cx, cy + absH / 2);
                ctx.bezierCurveTo(
                    minX, cy + absH / 2 - topCurveHeight,
                    minX, minY,
                    cx, minY + topCurveHeight
                );
                ctx.bezierCurveTo(
                    minX + absW, minY,
                    minX + absW, cy + absH / 2 - topCurveHeight,
                    cx, cy + absH / 2
                );
                ctx.closePath();
            } else if (shapeType === 'cross') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const x1 = minX + absW / 3;
                const x2 = minX + (2 * absW) / 3;
                const x3 = minX + absW;
                const y1 = minY + absH / 3;
                const y2 = minY + (2 * absH) / 3;
                const y3 = minY + absH;
                ctx.moveTo(x1, minY);
                ctx.lineTo(x2, minY);
                ctx.lineTo(x2, y1);
                ctx.lineTo(x3, y1);
                ctx.lineTo(x3, y2);
                ctx.lineTo(x2, y2);
                ctx.lineTo(x2, y3);
                ctx.lineTo(x1, y3);
                ctx.lineTo(x1, y2);
                ctx.lineTo(minX, y2);
                ctx.lineTo(minX, y1);
                ctx.lineTo(x1, y1);
                ctx.closePath();
            } else if (shapeType === 'trapezoid') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                ctx.moveTo(minX + absW * 0.25, minY);
                ctx.lineTo(minX + absW * 0.75, minY);
                ctx.lineTo(minX + absW, minY + absH);
                ctx.lineTo(minX, minY + absH);
                ctx.closePath();
            } else if (shapeType === 'arrow') {
                const headlen = Math.min(Math.abs(w), Math.abs(h)) * 0.3;
                const angle = Math.atan2(h, w);
                ctx.moveTo(startX, startY);
                ctx.lineTo(drawX, drawY);
                ctx.lineTo(drawX - headlen * Math.cos(angle - Math.PI / 6), drawY - headlen * Math.sin(angle - Math.PI / 6));
                ctx.moveTo(drawX, drawY);
                ctx.lineTo(drawX - headlen * Math.cos(angle + Math.PI / 6), drawY - headlen * Math.sin(angle + Math.PI / 6));
            } else if (shapeType === 'speech-bubble') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const radius = Math.min(absW, absH) * 0.2;
                const tailWidth = radius;
                const tailHeight = radius * 1.5;
                const tailX = minX + absW * 0.2;
                
                ctx.moveTo(minX + radius, minY);
                ctx.lineTo(minX + absW - radius, minY);
                ctx.quadraticCurveTo(minX + absW, minY, minX + absW, minY + radius);
                ctx.lineTo(minX + absW, minY + absH - radius - tailHeight);
                ctx.quadraticCurveTo(minX + absW, minY + absH - tailHeight, minX + absW - radius, minY + absH - tailHeight);
                
                ctx.lineTo(tailX + tailWidth, minY + absH - tailHeight);
                ctx.lineTo(tailX, minY + absH);
                ctx.lineTo(tailX, minY + absH - tailHeight);
                
                ctx.lineTo(minX + radius, minY + absH - tailHeight);
                ctx.quadraticCurveTo(minX, minY + absH - tailHeight, minX, minY + absH - radius - tailHeight);
                ctx.lineTo(minX, minY + radius);
                ctx.quadraticCurveTo(minX, minY, minX + radius, minY);
                ctx.closePath();
            } else if (shapeType === 'cloud') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                ctx.moveTo(minX + absW * 0.2, minY + absH * 0.85);
                ctx.bezierCurveTo(minX, minY + absH * 0.7, minX, minY + absH * 0.3, minX + absW * 0.25, minY + absH * 0.3);
                ctx.bezierCurveTo(minX + absW * 0.2, minY + absH * 0.05, minX + absW * 0.5, minY + absH * 0.05, minX + absW * 0.55, minY + absH * 0.25);
                ctx.bezierCurveTo(minX + absW * 0.7, minY + absH * 0.05, minX + absW * 0.95, minY + absH * 0.2, minX + absW * 0.85, minY + absH * 0.5);
                ctx.bezierCurveTo(minX + absW, minY + absH * 0.65, minX + absW * 0.85, minY + absH * 0.9, minX + absW * 0.6, minY + absH * 0.85);
                ctx.closePath();
            } else if (shapeType === 'ring') {
                const minX = Math.min(startX, drawX);
                const minY = Math.min(startY, drawY);
                const absW = Math.abs(w);
                const absH = Math.abs(h);
                const cx = minX + absW / 2;
                const cy = minY + absH / 2;
                const rx = absW / 2;
                const ry = absH / 2;
                ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
                ctx.moveTo(cx + rx * 0.5, cy);
                ctx.ellipse(cx, cy, rx * 0.5, ry * 0.5, 0, 0, 2 * Math.PI, true);
            }
            ctx.stroke();
        } else if ((isRulerMode || e.shiftKey || isQuickRulerSnapped.current) && (tool === 'pen' || tool === 'eraser')) {
            // Straight Line Ruler Mode: Draw pure, undisrupted straight lines like a physical ruler
            if (drawStart.current) {
                if (canvasSnapshot.current) {
                    ctx.putImageData(canvasSnapshot.current, 0, 0);
                }
                const startX = drawStart.current.x;
                const startY = drawStart.current.y;
                const { x: targetX, y: targetY, length, angle, isSnapped } = calculateRulerTarget(startX, startY, drawX, drawY, e.shiftKey);
                renderSymmetricRulerLines(ctx, startX, startY, targetX, targetY, tool, brushType);
                setRulerHUD({
                    startX,
                    startY,
                    currentX: targetX,
                    currentY: targetY,
                    length,
                    angle,
                    isSnapped
                });

                if (isDrawingOnSelectionRef.current && maskImageRef.current) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'destination-in';
                    ctx.drawImage(maskImageRef.current, 0, 0, ctx.canvas.width, ctx.canvas.height);
                    ctx.restore();
                }
            }
        } else if (tool === 'pen' && brushType === 'pixel') {
             if (lastPoint.current) {
                 drawPixelLine(ctx, lastPoint.current.x, lastPoint.current.y, drawX, drawY);
                 
                 if (symmetryMode !== 'none' && !isDrawingOnSelectionRef.current) {
                     if (symmetryMode === 'horizontal') {
                         drawPixelLine(ctx, canvasWidth - lastPoint.current.x, lastPoint.current.y, canvasWidth - drawX, drawY);
                     } else if (symmetryMode === 'vertical') {
                         drawPixelLine(ctx, lastPoint.current.x, canvasHeight - lastPoint.current.y, drawX, canvasHeight - drawY);
                     }
                 }
                 
                 lastPoint.current = { x: drawX, y: drawY };
             }
        } else if (tool === 'pen' && brushType === 'spray') {
             const density = Math.max(1, strokeWidth * 2);
             for (let i = 0; i < density; i++) {
                 const offsetX = (Math.random() - 0.5) * strokeWidth * 2;
                 const offsetY = (Math.random() - 0.5) * strokeWidth * 2;
                 if (offsetX * offsetX + offsetY * offsetY <= strokeWidth * strokeWidth) {
                     ctx.fillRect(drawX + offsetX, drawY + offsetY, 1, 1);
                     
                     if (symmetryMode !== 'none' && !isDrawingOnSelectionRef.current) {
                         if (symmetryMode === 'horizontal') {
                             ctx.fillRect(canvasWidth - (drawX + offsetX), drawY + offsetY, 1, 1);
                         } else if (symmetryMode === 'vertical') {
                             ctx.fillRect(drawX + offsetX, canvasHeight - (drawY + offsetY), 1, 1);
                         }
                     }
                 }
             }
        } else if (tool === 'motionPath') {
            motionPathPoints.current.push({ x, y });
            const activeCtx = activeCanvasRef.current?.getContext('2d');
            if (activeCtx) {
                activeCtx.lineTo(x, y);
                activeCtx.stroke();
            }
        } else if (tool === 'pen' || tool === 'eraser') {
            if (rulerHUD) {
                setRulerHUD(null);
            }

            // Quick-Hold auto-snap: if the user holds their stylus still at any point for 420ms, snap to ruler line
            if (!isRulerMode && !e.shiftKey && !isQuickRulerSnapped.current) {
                const hDist = holdStartPoint.current ? Math.hypot(drawX - holdStartPoint.current.x, drawY - holdStartPoint.current.y) : 999;
                if (hDist > 5) {
                    holdStartPoint.current = { x: drawX, y: drawY };
                    if (quickRulerTimer.current) clearTimeout(quickRulerTimer.current);
                    quickRulerTimer.current = setTimeout(() => {
                        if (isDrawing.current && (tool === 'pen' || tool === 'eraser')) {
                            isQuickRulerSnapped.current = true;
                            const activeContext = isDrawingOnSelectionRef.current ? selectionCanvasRef.current?.getContext('2d') : activeCanvasRef.current?.getContext('2d');
                            if (activeContext && canvasSnapshot.current && drawStart.current) {
                                activeContext.putImageData(canvasSnapshot.current, 0, 0);
                                const { x: snapX, y: snapY, length, angle, isSnapped } = calculateRulerTarget(drawStart.current.x, drawStart.current.y, drawX, drawY, false);
                                renderSymmetricRulerLines(activeContext, drawStart.current.x, drawStart.current.y, snapX, snapY, tool, brushType);
                                setRulerHUD({
                                    startX: drawStart.current.x,
                                    startY: drawStart.current.y,
                                    currentX: snapX,
                                    currentY: snapY,
                                    length,
                                    angle,
                                    isSnapped
                                });
                            }
                        }
                    }, 420);
                }
            }

            // Get the last registered smoothed point
            const lastSmoothed = points.current[points.current.length - 1] || { x: drawX, y: drawY };
            
            // Calculate distance to current raw cursor
            const dist = Math.sqrt((drawX - lastSmoothed.x) ** 2 + (drawY - lastSmoothed.y) ** 2);
            
            // Map the user-defined smoothing value (0-100) to a baseline stabilization strength
            const userSFactor = smoothing / 100;
            
            // For fast drawing, calculate dynamic speed-based smoothing (larger distance = higher stabilization to round out jaggy lines)
            // Distances over 25px get progressively more smoothed up to an extra 0.65 stabilization factor
            const speedSFactor = Math.min(0.65, dist / 120);
            
            const effectiveSFactor = Math.max(userSFactor, speedSFactor);
            
            // Calculate exponential moving average interpolation weight (1.0 = raw input, lower = smoother stabilized curve)
            // Even at 0 smoothing, we add a very small buffer for extremely fast strokes so they stay fluid
            const baseMinWeight = 0.15;
            const weight = Math.max(baseMinWeight, 1 - (effectiveSFactor * 0.85));
            
            const smoothedX = lastSmoothed.x + (drawX - lastSmoothed.x) * weight;
            const smoothedY = lastSmoothed.y + (drawY - lastSmoothed.y) * weight;
            
            points.current.push({ x: smoothedX, y: smoothedY });
            
            if (points.current.length === 2) {
                ctx.lineTo(smoothedX, smoothedY);
            } else if (points.current.length > 2) {
                const prevPoint = points.current[points.current.length - 2];
                const midPoint = {
                    x: (prevPoint.x + smoothedX) / 2,
                    y: (prevPoint.y + smoothedY) / 2
                };
                ctx.quadraticCurveTo(prevPoint.x, prevPoint.y, midPoint.x, midPoint.y);
            }
            
            if (symmetryMode !== 'none' && !isDrawingOnSelectionRef.current) {
                if (symmetryMode === 'horizontal') {
                    const symX = canvasWidth - smoothedX;
                    const symY = smoothedY;
                    symmetryPathPoints.current['h']?.push({ x: symX, y: symY });
                    
                    if (symmetryLastPoints.current['h']) {
                        ctx.moveTo(symmetryLastPoints.current['h'].x, symmetryLastPoints.current['h'].y);
                        if (symmetryPathPoints.current['h'] && symmetryPathPoints.current['h'].length > 2) {
                            const lastSymPoint = symmetryPathPoints.current['h'][symmetryPathPoints.current['h'].length - 2];
                            const midSymPoint = {
                                x: (lastSymPoint.x + symX) / 2,
                                y: (lastSymPoint.y + symY) / 2
                            };
                            ctx.quadraticCurveTo(lastSymPoint.x, lastSymPoint.y, midSymPoint.x, midSymPoint.y);
                        } else {
                            ctx.lineTo(symX, symY);
                        }
                    }
                    symmetryLastPoints.current['h'] = { x: symX, y: symY };
                } else if (symmetryMode === 'vertical') {
                    const symX = smoothedX;
                    const symY = canvasHeight - smoothedY;
                    symmetryPathPoints.current['v']?.push({ x: symX, y: symY });
                    
                    if (symmetryLastPoints.current['v']) {
                        ctx.moveTo(symmetryLastPoints.current['v'].x, symmetryLastPoints.current['v'].y);
                        if (symmetryPathPoints.current['v'] && symmetryPathPoints.current['v'].length > 2) {
                            const lastSymPoint = symmetryPathPoints.current['v'][symmetryPathPoints.current['v'].length - 2];
                            const midSymPoint = {
                                x: (lastSymPoint.x + symX) / 2,
                                y: (lastSymPoint.y + symY) / 2
                            };
                            ctx.quadraticCurveTo(lastSymPoint.x, lastSymPoint.y, midSymPoint.x, midSymPoint.y);
                        } else {
                            ctx.lineTo(symX, symY);
                        }
                    }
                    symmetryLastPoints.current['v'] = { x: symX, y: symY };
                }
                
                // Move back to main path so the next line segment continues correctly
                if (points.current.length > 2) {
                    const prevPoint = points.current[points.current.length - 2];
                    const midPoint = {
                        x: (prevPoint.x + smoothedX) / 2,
                        y: (prevPoint.y + smoothedY) / 2
                    };
                    ctx.moveTo(midPoint.x, midPoint.y);
                } else {
                    ctx.moveTo(smoothedX, smoothedY);
                }
            }
            
            ctx.stroke();
        }

        if (isDrawingOnSelectionRef.current && maskImageRef.current) {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-in';
            ctx.drawImage(maskImageRef.current, 0, 0, ctx.canvas.width, ctx.canvas.height);
            ctx.restore();
        }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    try {
        e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
        // Ignore release capture error
    }

    if (e.button === 2) {
        isGesture.current = false;
        lastPanPoint.current = null;
    }

    // Only unlock gesture and reset multi-touch parameters once ALL fingers have lifted off
    if (pointers.current.size === 0) {
        gestureLocked.current = false;
        isGesture.current = false;
        initialPinchDistance.current = null;
        initialAngle.current = null;
        lastPanPoint.current = null;
    }

    // If a gesture was active or locked, abort any drawing or pending tap actions
    if (gestureLocked.current || isGesture.current) {
        cancelStrokeAndRestoreCanvas();
        return;
    }

    // Execute pending discrete tap tool actions (eyedropper, wand, fill) only if no gesture occurred and no drag movement
    if (pendingTapAction.current && !hasMoved.current) {
        const action = pendingTapAction.current;
        pendingTapAction.current = null;

        if (action.tool === 'eyedropper') {
            pickColor(action.x, action.y);
        } else if (action.tool === 'wand') {
            const ctx = activeCanvasRef.current?.getContext('2d');
            if (ctx) {
                // If an actor or text is currently selected, commit it first before selecting canvas gaps
                if (selection && (selection.actorId || selection.type === 'text')) {
                    onSelectionCommit();
                }

                const currentSel = (selection && !selection.actorId && selection.type !== 'text') ? selection : null;

                // Check if user clicked on an already-selected gap in the current wand selection
                let didDeselect = false;
                if (currentSel) {
                    const isOutsideClick = action.x < 0 || action.y < 0 || action.x >= ctx.canvas.width || action.y >= ctx.canvas.height;
                    const clickX = isOutsideClick ? Math.max(0, Math.min(ctx.canvas.width - 1, Math.floor(action.x))) : Math.floor(action.x);
                    const clickY = isOutsideClick ? Math.max(0, Math.min(ctx.canvas.height - 1, Math.floor(action.y))) : Math.floor(action.y);
                    const localX = clickX - currentSel.x;
                    const localY = clickY - currentSel.y;

                    // Ensure selectionMaskCanvasRef is available
                    if (!selectionMaskCanvasRef.current && maskImageRef.current) {
                        const mCanvas = document.createElement('canvas');
                        mCanvas.width = currentSel.width;
                        mCanvas.height = currentSel.height;
                        const mc = mCanvas.getContext('2d');
                        mc?.drawImage(maskImageRef.current, 0, 0, currentSel.width, currentSel.height);
                        selectionMaskCanvasRef.current = mCanvas;
                    }

                    const sCtx = selectionCanvasRef.current?.getContext('2d');
                    const mCtx = selectionMaskCanvasRef.current?.getContext('2d');
                    
                    const checkPixel = (lx: number, ly: number) => {
                        if (lx < 0 || lx >= currentSel.width || ly < 0 || ly >= currentSel.height) return false;
                        const sPix = sCtx?.getImageData(lx, ly, 1, 1).data;
                        const mPix = mCtx?.getImageData(lx, ly, 1, 1).data;
                        return Boolean((sPix && sPix[3] > 0) || (mPix && mPix[3] > 0));
                    };

                    let isSelected = false;
                    let targetX = localX;
                    let targetY = localY;

                    if (localX >= 0 && localX < currentSel.width && localY >= 0 && localY < currentSel.height) {
                        isSelected = checkPixel(localX, localY);
                        if (!isSelected) {
                            // Search within small 3px radius in case user clicked near an edge/boundary
                            for (let r = 1; r <= 3 && !isSelected; r++) {
                                for (let dy = -r; dy <= r && !isSelected; dy++) {
                                    for (let dx = -r; dx <= r && !isSelected; dx++) {
                                        const nx = localX + dx;
                                        const ny = localY + dy;
                                        if (checkPixel(nx, ny)) {
                                            isSelected = true;
                                            targetX = nx;
                                            targetY = ny;
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // If clicked outside the canvas, check if the outside canvas gap is currently selected
                    if (isOutsideClick && !isSelected) {
                        const corners = [
                            [0, 0],
                            [ctx.canvas.width - 1, 0],
                            [0, ctx.canvas.height - 1],
                            [ctx.canvas.width - 1, ctx.canvas.height - 1]
                        ];
                        for (const [cx, cy] of corners) {
                            const clx = cx - currentSel.x;
                            const cly = cy - currentSel.y;
                            if (checkPixel(clx, cly)) {
                                isSelected = true;
                                targetX = clx;
                                targetY = cly;
                                break;
                            }
                        }
                        if (!isSelected) {
                            const maxDist = Math.max(ctx.canvas.width, ctx.canvas.height);
                            for (let offset = 0; offset < maxDist && !isSelected; offset++) {
                                const testPts = [
                                    [Math.max(0, Math.min(ctx.canvas.width - 1, clickX + offset)), clickY],
                                    [Math.max(0, Math.min(ctx.canvas.width - 1, clickX - offset)), clickY],
                                    [clickX, Math.max(0, Math.min(ctx.canvas.height - 1, clickY + offset))],
                                    [clickX, Math.max(0, Math.min(ctx.canvas.height - 1, clickY - offset))]
                                ];
                                for (const [tx, ty] of testPts) {
                                    const lx = tx - currentSel.x;
                                    const ly = ty - currentSel.y;
                                    if (checkPixel(lx, ly)) {
                                        isSelected = true;
                                        targetX = lx;
                                        targetY = ly;
                                        break;
                                    }
                                }
                            }
                        }
                    }

                    if (isSelected) {
                        didDeselect = true;
                        // User clicked an already selected gap -> toggle/unselect it!
                        const updatedSel = deselectWandGap(
                            ctx,
                            currentSel,
                            targetX,
                            targetY,
                            selectionCanvasRef.current,
                            selectionMaskCanvasRef.current
                        );

                            saveCanvas();
                            if (!updatedSel) {
                                // All gaps were deselected
                                selectionMaskCanvasRef.current = null;
                                maskImageRef.current = null;
                                onSelectionUpdate(null);
                            } else {
                                selectionMaskCanvasRef.current = updatedSel.maskCanvas || null;
                                if (selectionCanvasRef.current && updatedSel.tempCanvas) {
                                    selectionCanvasRef.current.width = updatedSel.width;
                                    selectionCanvasRef.current.height = updatedSel.height;
                                    const sc = selectionCanvasRef.current.getContext('2d');
                                    sc?.drawImage(updatedSel.tempCanvas, 0, 0);
                                }
                                if (updatedSel.maskUrl) {
                                    const mImg = new Image();
                                    mImg.onload = () => { maskImageRef.current = mImg; };
                                    mImg.src = updatedSel.maskUrl;
                                }
                                onSelectionUpdate(updatedSel);
                            }
                        }
                }

                if (!didDeselect) {
                    // User clicked to select a gap (first gap or additional gap, including outside canvas)
                    const newGapSelection = magicWandSelect(ctx, Math.floor(action.x), Math.floor(action.y), fillTolerance);
                    if (newGapSelection) {
                        saveCanvas();
                        if (currentSel) {
                            // Merge new gap into existing selection alongside previously selected gap(s)
                            const combined = mergeWandSelections(
                                currentSel,
                                newGapSelection,
                                selectionCanvasRef.current,
                                selectionMaskCanvasRef.current,
                                maskImageRef.current
                            );
                            selectionMaskCanvasRef.current = combined.maskCanvas || null;
                            if (selectionCanvasRef.current && combined.tempCanvas) {
                                selectionCanvasRef.current.width = combined.width;
                                selectionCanvasRef.current.height = combined.height;
                                const sc = selectionCanvasRef.current.getContext('2d');
                                sc?.drawImage(combined.tempCanvas, 0, 0);
                            }
                            if (combined.maskUrl) {
                                const mImg = new Image();
                                mImg.onload = () => { maskImageRef.current = mImg; };
                                mImg.src = combined.maskUrl;
                            }
                            onSelectionUpdate(combined);
                        } else {
                            // First gap selected!
                            selectionMaskCanvasRef.current = newGapSelection.maskCanvas || null;
                            if (newGapSelection.maskUrl) {
                                const mImg = new Image();
                                mImg.onload = () => { maskImageRef.current = mImg; };
                                mImg.src = newGapSelection.maskUrl;
                            }
                            onSelectionCreate({ ...newGapSelection, originX: newGapSelection.x, originY: newGapSelection.y });
                        }
                    }
                }
            }
        } else if (action.tool === 'fill') {
            const isActOnSel = isDrawingOnSelectionRef.current;
            const ctx = isActOnSel ? selectionCanvasRef.current?.getContext('2d') : activeCanvasRef.current?.getContext('2d');
            if (ctx) {
                floodFill(ctx, Math.floor(action.mx), Math.floor(action.my), color, fillOpacity, fillTolerance);
                if (!isActOnSel) {
                    saveCanvas();
                } else {
                    const newUrl = selectionCanvasRef.current?.toDataURL();
                    if (newUrl) onSelectionUpdate({ ...selection!, dataUrl: newUrl });
                }
            }
        }
        isDrawing.current = false;
        isDrawingOnSelectionRef.current = false;
        drawStart.current = null;
        preStrokeCanvasSnapshot.current = null;
        preStrokeSelectionSnapshot.current = null;
        return;
    }

    if (tool === 'select' || tool === 'lasso' || tool === 'wand') {
        if (tool === 'select' && selectionMode.current === 'create' && dragStart.current) {
            const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);
            const startX = dragStart.current.x;
            const startY = dragStart.current.y;
            const width = Math.abs(x - startX);
            const height = Math.abs(y - startY);
            const left = Math.min(x, startX);
            const top = Math.min(y, startY);

            if (width > 5 && height > 5) {
                const ctx = activeCanvasRef.current?.getContext('2d');
                if (ctx) {
                    const imageData = ctx.getImageData(left, top, width, height);
                    const tempCanvas = document.createElement('canvas');
                    tempCanvas.width = width;
                    tempCanvas.height = height;
                    const tempCtx = tempCanvas.getContext('2d');
                    tempCtx?.putImageData(imageData, 0, 0);
                    ctx.clearRect(left, top, width, height);
                    saveCanvas(); 
                    onSelectionCreate({ 
                        x: left, 
                        y: top, 
                        width, 
                        height, 
                        dataUrl: tempCanvas.toDataURL(), 
                        rotation: 0, 
                        scaleX: 1, 
                        scaleY: 1, 
                        anchorX: width / 2, 
                        anchorY: height / 2, 
                        selectionType: 'rectangle',
                        originX: left,
                        originY: top
                    });
                }
            }
            setIsCreatingSelection(false);
        } else if (tool === 'lasso' && selectionMode.current === 'create') {
            if (lassoPoints.current.length > 2) {
                const ctx = activeCanvasRef.current?.getContext('2d');
                if (ctx) {
                    const newSelection = lassoSelect(ctx, lassoPoints.current);
                    if (newSelection) {
                        saveCanvas();
                        onSelectionCreate({ ...newSelection, originX: newSelection.x, originY: newSelection.y });
                    }
                }
            }
            setIsCreatingSelection(false);
            lassoPoints.current = [];
        } else if (selectionMode.current && latestSelectionState.current) {
            onSelectionUpdate(latestSelectionState.current);
        }
    }

    selectionMode.current = null;
    dragStart.current = null;
    initialSelection.current = null;

    if (quickRulerTimer.current) {
        clearTimeout(quickRulerTimer.current);
        quickRulerTimer.current = null;
    }
    const hadRulerHUD = !!rulerHUD;
    if (rulerHUD) {
        lastRulerPoint.current = { x: rulerHUD.currentX, y: rulerHUD.currentY };
        setRulerHUD(null);
    } else if (drawStart.current) {
        lastRulerPoint.current = { x: drawStart.current.x, y: drawStart.current.y };
    }
    isQuickRulerSnapped.current = false;

    if (isDrawing.current) {
        const ctx = isDrawingOnSelectionRef.current ? selectionCanvasRef.current?.getContext('2d') : activeCanvasRef.current?.getContext('2d');
        if (ctx) {
            if (hadRulerHUD) {
                ctx.closePath();
                ctx.globalCompositeOperation = 'source-over';
                if (!isDrawingOnSelectionRef.current) saveCanvas();
                else {
                    const newUrl = selectionCanvasRef.current?.toDataURL();
                    if (newUrl) onSelectionUpdate({ ...selection!, dataUrl: newUrl });
                }
            } else if ((tool === 'pen' && brushType !== 'spray' && brushType !== 'pixel') || tool === 'eraser') {
                if (!hasMoved.current && drawStart.current) {
                    ctx.lineTo(drawStart.current.x, drawStart.current.y);
                    
                    if (symmetryMode !== 'none' && !isDrawingOnSelectionRef.current) {
                        if (symmetryMode === 'horizontal') {
                            const symX = canvasWidth - drawStart.current.x;
                            const symY = drawStart.current.y;
                            ctx.moveTo(symX, symY);
                            ctx.lineTo(symX, symY);
                        } else if (symmetryMode === 'vertical') {
                            const symX = drawStart.current.x;
                            const symY = canvasHeight - drawStart.current.y;
                            ctx.moveTo(symX, symY);
                            ctx.lineTo(symX, symY);
                        }
                    }
                    
                    ctx.stroke();
                }
                ctx.closePath();
                ctx.globalCompositeOperation = 'source-over';
                
                if (!isDrawingOnSelectionRef.current) saveCanvas();
                else {
                    const newUrl = selectionCanvasRef.current?.toDataURL();
                    if (newUrl) onSelectionUpdate({ ...selection!, dataUrl: newUrl });
                }
            } else if (brushType === 'pixel') {
                if (!hasMoved.current && drawStart.current) {
                    setupBrush(ctx);
                    const size = Math.floor(strokeWidth);
                    ctx.fillStyle = color;
                    ctx.fillRect(Math.floor(drawStart.current.x - size/2), Math.floor(drawStart.current.y - size/2), size, size);
                    
                    if (symmetryMode !== 'none' && !isDrawingOnSelectionRef.current) {
                        if (symmetryMode === 'horizontal') {
                            const symX = canvasWidth - drawStart.current.x;
                            const symY = drawStart.current.y;
                            ctx.fillRect(Math.floor(symX - size/2), Math.floor(symY - size/2), size, size);
                        } else if (symmetryMode === 'vertical') {
                            const symX = drawStart.current.x;
                            const symY = canvasHeight - drawStart.current.y;
                            ctx.fillRect(Math.floor(symX - size/2), Math.floor(symY - size/2), size, size);
                        }
                    }
                }
                if (!isDrawingOnSelectionRef.current) saveCanvas();
                else {
                    const newUrl = selectionCanvasRef.current?.toDataURL();
                    if (newUrl) onSelectionUpdate({ ...selection!, dataUrl: newUrl });
                }
            } else if (brushType === 'spray') {
                 if (!isDrawingOnSelectionRef.current) saveCanvas();
                 else {
                     const newUrl = selectionCanvasRef.current?.toDataURL();
                     if (newUrl) onSelectionUpdate({ ...selection!, dataUrl: newUrl });
                 }
            } else if (tool === 'shape') {
                ctx.closePath();
                if (!isDrawingOnSelectionRef.current) saveCanvas();
                else {
                    const newUrl = selectionCanvasRef.current?.toDataURL();
                    if (newUrl) onSelectionUpdate({ ...selection!, dataUrl: newUrl });
                }
            } else if (tool === 'motionPath') {
                ctx.closePath();
                if (canvasSnapshot.current) {
                    ctx.putImageData(canvasSnapshot.current, 0, 0);
                }
                if (motionPathPoints.current.length > 5) {
                    onApplyMotionPath(motionPathPoints.current);
                }
                motionPathPoints.current = [];
            }
        }
        isDrawing.current = false;
        isDrawingOnSelectionRef.current = false;
        drawStart.current = null;
        lastPoint.current = null;
        canvasSnapshot.current = null;
        preStrokeCanvasSnapshot.current = null;
        preStrokeSelectionSnapshot.current = null;
    }
  };

  const saveCanvas = () => {
    if (!activeCanvasRef.current) return;
    const dataUrl = activeCanvasRef.current.toDataURL('image/png');
    onUpdateLayer(activeLayerId, dataUrl);
  };

  const handleWheel = (e: React.WheelEvent) => {
    // Standard panning with wheel, zoom is handled by multi-touch/pinch in onPointerMove
    transform.current.x -= e.deltaX;
    transform.current.y -= e.deltaY;
    updateTransformStyle();
  };

  if (!currentFrame) return null;

  const handleSelectionDoubleClick = () => {
      const s = latestSelectionState.current;
      if (s && s.type === 'text' && s.textData) {
          setTextInput({
              x: s.x,
              y: s.y,
              value: s.textData.text,
              font: s.textData.font,
              color: s.textData.color,
              fontSize: s.textData.fontSize
          });
          onSelectionDelete();
      }
  };

  return (
    <div 
      ref={containerRef} 
      className="relative w-full h-full flex items-center justify-center bg-[#2a2a2a] overflow-visible touch-none"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
      onDragOver={(e) => {
        if (selection && selection.selectionType === 'wand') {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(e) => {
        if (selection && selection.selectionType === 'wand') {
          const files = e.dataTransfer.files;
          if (files && files.length > 0 && files[0].type.startsWith('image/')) {
            e.preventDefault();
            e.stopPropagation();
            const reader = new FileReader();
            reader.onload = (ev) => {
              const dataUrl = ev.target?.result as string;
              if (dataUrl) {
                applyPastedImageToWandGap(dataUrl);
              }
            };
            reader.readAsDataURL(files[0]);
          }
        }
      }}
    >
        <div 
            ref={transformRef}
            className={`relative origin-center transition-shadow duration-300 overflow-visible ${cameraMode ? '' : 'shadow-2xl border border-white/20'}`}
            style={{ 
                transform: `translate(${transform.current.x}px, ${transform.current.y}px) rotate(${transform.current.rotation}deg) scale(${transform.current.scale})`,
                width: canvasWidth, 
                height: canvasHeight,
                imageRendering: 'auto',
                background: (currentFrame.background || background).type === 'gradient3' ? ((currentFrame.background || background).gradientColors ? `linear-gradient(to bottom right, ${(currentFrame.background || background).gradientColors!.join(', ')})` : '#ffffff') : ((currentFrame.background || background).color === 'transparent' ? 'transparent' : (currentFrame.background || background).color)
            }}
        >
            {cameraMode && (
                <div className="absolute inset-0 pointer-events-none z-[150] shadow-[0_0_0_10000px_rgba(0,0,0,0.7)]" />
            )}
            {cameraMode && (
                <div className="absolute inset-0 pointer-events-none z-[160] border-2 border-[var(--accent-color)]" />
            )}
            {(currentFrame.backgroundImage !== undefined ? currentFrame.backgroundImage : backgroundImage) && (
                <img src={(currentFrame.backgroundImage !== undefined ? currentFrame.backgroundImage : backgroundImage)!} alt="Background" className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none select-none" />
            )}
            
            {showGrid && !isPlaying && (
                <div 
                    className="absolute inset-0 pointer-events-none z-[90] opacity-20"
                    style={{
                        backgroundImage: `linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)`,
                        backgroundSize: '20px 20px'
                    }}
                />
            )}

            {onionSkin && !isPlaying && beforeFrames.map((f, i) => f.thumbnailUrl && (
                <div 
                    key={`before-${f.id}-${i}`}
                    className="absolute inset-0 pointer-events-none z-0" 
                    style={{ 
                        opacity: onionSkinSettings.beforeOpacity / (i + 1),
                        filter: `url(#onion-before)`
                    }}
                >
                    <img src={f.thumbnailUrl} alt="" className="w-full h-full" />
                </div>
            ))}
            
            {onionSkin && !isPlaying && afterFrames.map((f, i) => f.thumbnailUrl && (
                <div 
                    key={`after-${f.id}-${i}`}
                    className="absolute inset-0 pointer-events-none z-0" 
                    style={{ 
                        opacity: onionSkinSettings.afterOpacity / (i + 1),
                        filter: `url(#onion-after)`
                    }}
                >
                     <img src={f.thumbnailUrl} alt="" className="w-full h-full" />
                </div>
            ))}

            {/* SVG Filters for Onion Skinning */}
            <svg width="0" height="0" className="absolute">
                <defs>
                    <filter id="onion-before">
                        <feFlood floodColor={onionSkinSettings.beforeColor} result="flood" />
                        <feComposite in="flood" in2="SourceAlpha" operator="in" />
                    </filter>
                    <filter id="onion-after">
                        <feFlood floodColor={onionSkinSettings.afterColor} result="flood" />
                        <feComposite in="flood" in2="SourceAlpha" operator="in" />
                    </filter>
                </defs>
            </svg>

            {(() => {
                const folderMap = new Map(layerFolders.map(f => [f.id, f]));
                return layers.map((layer, index) => {
                    const parentFolder = layer.folderId ? folderMap.get(layer.folderId) : undefined;
                    const isVisible = layer.isVisible && (parentFolder ? parentFolder.isVisible : true);
                    if (!isVisible) return null;
                    
                    if (layer.id === activeLayerId) {
                        return (
                            <canvas
                                key={layer.id}
                                ref={activeCanvasRef}
                                width={canvasWidth}
                                height={canvasHeight}
                                className="absolute inset-0 w-full h-full"
                                style={{ 
                                    zIndex: index + 10,
                                    cursor: isGesture.current ? 'grabbing' : (tool === 'select' || tool === 'text' ? 'text' : tool === 'wand' ? 'crosshair' : 'crosshair'),
                                    opacity: layer.opacity,
                                    mixBlendMode: getMixBlendMode(layer.blendMode)
                                }}
                            />
                        );
                    }

                    const layerData = currentFrame.layers?.[layer.id];
                    if (!layerData) return null;
                    return (
                        <img 
                            key={layer.id} 
                            src={layerData} 
                            alt="" 
                            className="absolute inset-0 w-full h-full pointer-events-none" 
                            style={{
                                zIndex: index + 10,
                                opacity: layer.opacity,
                                mixBlendMode: getMixBlendMode(layer.blendMode)
                            }}
                        />
                    );
                });
            })()}

            {actors.map(actor => (
                <div
                    key={actor.id}
                    className="absolute z-[190]"
                    style={{
                        left: actor.x,
                        top: actor.y,
                        width: actor.width,
                        height: actor.height,
                        transform: `rotate(${actor.rotation}deg) scale(${actor.scaleX}, ${actor.scaleY})`,
                        opacity: (selection && selection.actorId === actor.id && selection.opacity !== undefined) ? selection.opacity : actor.opacity,
                        pointerEvents: tool === 'select' && (!selection || selection.actorId !== actor.id) ? 'auto' : 'none',
                        cursor: tool === 'select' ? 'pointer' : 'default'
                    }}
                    onPointerDown={(e) => {
                        if (tool === 'select' && onSelectActor) {
                            e.stopPropagation();
                            onSelectActor(actor.id);
                        }
                    }}
                >
                    <img 
                        src={actor.dataUrl} 
                        className="w-full h-full" 
                        alt={actor.name} 
                    />
                </div>
            ))}

            {selection && (
                <div 
                    ref={selectionOverlayRef}
                    className="absolute z-[200] select-none overflow-visible pointer-events-auto group" 
                    onPointerDown={handleSelectionPointerDown}
                    onDoubleClick={handleSelectionDoubleClick}
                    style={{
                        left: selection.x,
                        top: selection.y,
                        width: selection.width,
                        height: selection.height,
                        transform: `rotate(${selection.rotation}deg) scale(${selection.scaleX}, ${selection.scaleY})`,
                        transformOrigin: `${selection.anchorX ?? selection.width / 2}px ${selection.anchorY ?? selection.height / 2}px`,
                        cursor: tool === 'wand' ? 'crosshair' : 'move'
                    }}
                >
                    <canvas 
                        ref={selectionCanvasRef} 
                        width={selection.width} 
                        height={selection.height} 
                        className="w-full h-full select-none pointer-events-none transition-opacity duration-75" 
                        style={{ opacity: selection.opacity !== undefined ? selection.opacity : 1 }}
                    />
                    <canvas 
                        ref={selectionMaskCanvasRef} 
                        width={selection.width} 
                        height={selection.height} 
                        className="hidden pointer-events-none" 
                    />
                    
                    {/* Interactive Selection UI */}
                    <div className="absolute inset-0 border-4 border-[#007AFF] pointer-events-none shadow-[0_0_15px_rgba(0,122,255,0.3)]"></div>

                    {/* Commit/Delete/Make Symbol/Opacity/Rotate Direct Overlay Toolbar - Positioned below the selection so top rotation handle is completely unobstructed */}
                    <div 
                        data-interactive="true"
                        onPointerDown={(e) => { e.stopPropagation(); }}
                        onPointerUp={(e) => { e.stopPropagation(); }}
                        onMouseDown={(e) => { e.stopPropagation(); }}
                        onTouchStart={(e) => { e.stopPropagation(); }}
                        onTouchEnd={(e) => { e.stopPropagation(); }}
                        className="absolute top-[calc(100%+16px)] left-1/2 -translate-x-1/2 flex items-center gap-2 pointer-events-auto z-[260] bg-[#141414]/95 backdrop-blur-md px-2.5 py-1.5 rounded-full shadow-2xl border border-white/25 select-none"
                    >
                        {selection.selectionType === 'wand' && (
                            <div 
                                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/30 text-blue-300 text-xs font-semibold border border-blue-500/30 whitespace-nowrap shadow-inner mr-0.5" 
                                title="Click more gaps to select alongside existing ones, or click an already selected gap to remove it"
                            >
                                <Icons.Wand2 size={13} className="text-blue-400 animate-pulse" />
                                <span>{selection.gapCount && selection.gapCount > 1 ? `${selection.gapCount} Gaps Selected` : '1 Gap Selected'}</span>
                            </div>
                        )}
                        {selection.selectionType === 'wand' && (
                            <button 
                                type="button"
                                data-interactive="true"
                                onPointerDown={(e) => { e.stopPropagation(); }}
                                onPointerUp={(e) => { e.stopPropagation(); }}
                                onMouseDown={(e) => { e.stopPropagation(); }}
                                onTouchStart={(e) => { e.stopPropagation(); }}
                                onTouchEnd={(e) => { e.stopPropagation(); }}
                                onClick={handlePasteIntoWandGapAction}
                                className="bg-indigo-600/90 hover:bg-indigo-500 active:scale-95 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer transition-all border border-indigo-400/30 shrink-0"
                                title="Paste image into selected gap(s) from clipboard or file (Ctrl+V)"
                            >
                                <Icons.Clipboard size={14} className="text-indigo-200" />
                                <span>Paste into Gap</span>
                            </button>
                        )}
                        {/* Real-time Opacity Slider */}
                        <div 
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 transition-colors border border-white/20 text-white text-xs shrink-0 select-none shadow-inner"
                            title="Selection Opacity (fade active selection in real-time)"
                            data-interactive="true"
                            onPointerDown={(e) => { e.stopPropagation(); }}
                            onPointerUp={(e) => { e.stopPropagation(); }}
                            onMouseDown={(e) => { e.stopPropagation(); }}
                            onTouchStart={(e) => { e.stopPropagation(); }}
                            onTouchEnd={(e) => { e.stopPropagation(); }}
                        >
                            <Icons.SlidersHorizontal size={13} className="text-blue-400 shrink-0" />
                            <span className="text-[11px] font-semibold text-gray-200 shrink-0">Opacity</span>
                            <input 
                                type="range"
                                min="0"
                                max="100"
                                data-interactive="true"
                                value={Math.round((selection.opacity !== undefined ? selection.opacity : 1) * 100)}
                                onChange={(e) => {
                                    const val = Math.max(0, Math.min(100, Number(e.target.value))) / 100;
                                    handleSelectionOpacityChange(val);
                                }}
                                onInput={(e) => {
                                    const val = Math.max(0, Math.min(100, Number((e.target as HTMLInputElement).value))) / 100;
                                    if (selectionCanvasRef.current) {
                                        selectionCanvasRef.current.style.opacity = String(val);
                                    }
                                }}
                                className="w-14 sm:w-16 h-1.5 bg-gray-700/80 rounded-lg appearance-none cursor-pointer accent-[#007AFF] hover:accent-blue-400"
                            />
                            <span className="text-[11px] font-mono font-bold text-blue-300 min-w-[28px] text-right">
                                {Math.round((selection.opacity !== undefined ? selection.opacity : 1) * 100)}%
                            </span>
                        </div>

                        {/* Real-time Manual Rotation Slider & Angle Display */}
                        <div 
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 transition-colors border border-white/20 text-white text-xs shrink-0 select-none shadow-inner"
                            title="Manual Rotation (drag slider or handle above to rotate)"
                            data-interactive="true"
                            onPointerDown={(e) => { e.stopPropagation(); }}
                            onPointerUp={(e) => { e.stopPropagation(); }}
                            onMouseDown={(e) => { e.stopPropagation(); }}
                            onTouchStart={(e) => { e.stopPropagation(); }}
                            onTouchEnd={(e) => { e.stopPropagation(); }}
                        >
                            <Icons.RotateCw size={13} className="text-blue-400 shrink-0" />
                            <span className="text-[11px] font-semibold text-gray-200 shrink-0">Rotate</span>
                            <input 
                                type="range"
                                min="0"
                                max="360"
                                step="1"
                                data-interactive="true"
                                value={Math.round((((selection.rotation || 0) % 360) + 360) % 360)}
                                onChange={(e) => {
                                    handleSelectionRotationChange(Number(e.target.value));
                                }}
                                className="w-14 sm:w-16 h-1.5 bg-gray-700/80 rounded-lg appearance-none cursor-pointer accent-[#007AFF] hover:accent-blue-400"
                            />
                            <span className="text-[11px] font-mono font-bold text-blue-300 min-w-[28px] text-right">
                                {Math.round((((selection.rotation || 0) % 360) + 360) % 360)}°
                            </span>
                        </div>

                        {/* Quick 90° Rotate Button */}
                        <button 
                            type="button"
                            data-interactive="true"
                            onPointerDown={(e) => { e.stopPropagation(); }}
                            onPointerUp={(e) => { e.stopPropagation(); }}
                            onMouseDown={(e) => { e.stopPropagation(); }}
                            onTouchStart={(e) => { e.stopPropagation(); }}
                            onTouchEnd={(e) => { e.stopPropagation(); }}
                            onClick={handleRotate90SelectionAction}
                            className="bg-blue-600/80 hover:bg-blue-500 active:scale-95 text-white px-2.5 py-1.5 rounded-full text-xs font-bold shadow-md flex items-center gap-1 cursor-pointer transition-all border border-blue-400/30 shrink-0"
                            title="Rotate 90° Clockwise"
                        >
                            <Icons.RotateCw size={13} />
                            <span>90°</span>
                        </button>

                        <button 
                            type="button"
                            data-interactive="true"
                            onPointerDown={(e) => { e.stopPropagation(); }}
                            onPointerUp={(e) => { e.stopPropagation(); }}
                            onMouseDown={(e) => { e.stopPropagation(); }}
                            onTouchStart={(e) => { e.stopPropagation(); }}
                            onTouchEnd={(e) => { e.stopPropagation(); }}
                            onClick={handleCommitSelectionAction}
                            className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer transition-all border border-emerald-400/30"
                            title={t('canvas.commit')}
                        >
                            <Icons.Check size={14} /> <span>{t('canvas.commit')}</span>
                        </button>
                        {onSelectionMakeSymbol && (
                          <button 
                              type="button"
                              data-interactive="true"
                              onPointerDown={(e) => { e.stopPropagation(); }}
                              onPointerUp={(e) => { e.stopPropagation(); }}
                              onMouseDown={(e) => { e.stopPropagation(); }}
                              onTouchStart={(e) => { e.stopPropagation(); }}
                              onTouchEnd={(e) => { e.stopPropagation(); }}
                              onClick={handleMakeSymbolSelectionAction}
                              className="bg-amber-500 hover:bg-amber-400 active:scale-95 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer transition-all border border-amber-300/30"
                              title="Make Symbol"
                          >
                              <Icons.Box size={14} /> <span>Make Symbol</span>
                          </button>
                        )}
                        <button 
                            type="button"
                            data-interactive="true"
                            onPointerDown={(e) => { e.stopPropagation(); }}
                            onPointerUp={(e) => { e.stopPropagation(); }}
                            onMouseDown={(e) => { e.stopPropagation(); }}
                            onTouchStart={(e) => { e.stopPropagation(); }}
                            onTouchEnd={(e) => { e.stopPropagation(); }}
                            onClick={handleDeleteSelectionAction}
                            className="bg-red-600 hover:bg-red-500 active:scale-95 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer transition-all border border-red-400/30"
                            title={t('canvas.delete')}
                        >
                            <Icons.Trash2 size={14} /> <span>{t('canvas.delete')}</span>
                        </button>
                        {selection.selectionType === 'wand' && (
                            <button 
                                type="button"
                                data-interactive="true"
                                onPointerDown={(e) => { e.stopPropagation(); }}
                                onPointerUp={(e) => { e.stopPropagation(); }}
                                onMouseDown={(e) => { e.stopPropagation(); }}
                                touch-action="none"
                                onTouchStart={(e) => { e.stopPropagation(); }}
                                onTouchEnd={(e) => { e.stopPropagation(); }}
                                onClick={handleUnselectAllGapsAction}
                                className="bg-gray-700/90 hover:bg-gray-600 active:scale-95 text-gray-200 hover:text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer transition-all border border-white/20"
                                title="Unselect all gaps (restores them to canvas)"
                            >
                                <Icons.X size={14} className="text-gray-300" /> <span>Unselect All</span>
                            </button>
                        )}
                    </div>
                    
                    {/* Corner Handles - Always accessible */}
                    <div onPointerDown={(e) => handleResizePointerDown(e, 'resize-tl')} className="absolute -top-3 -left-3 w-6 h-6 bg-white border-2 border-[#007AFF] rounded shadow-lg z-40 cursor-nwse-resize pointer-events-auto" style={{ cursor: getResizeCursor('resize-tl', selection.rotation, selection.scaleX, selection.scaleY) }} />
                    <div onPointerDown={(e) => handleResizePointerDown(e, 'resize-tr')} className="absolute -top-3 -right-3 w-6 h-6 bg-white border-2 border-[#007AFF] rounded shadow-lg z-40 cursor-nesw-resize pointer-events-auto" style={{ cursor: getResizeCursor('resize-tr', selection.rotation, selection.scaleX, selection.scaleY) }} />
                    <div onPointerDown={(e) => handleResizePointerDown(e, 'resize-bl')} className="absolute -bottom-3 -left-3 w-6 h-6 bg-white border-2 border-[#007AFF] rounded shadow-lg z-40 cursor-nesw-resize pointer-events-auto" style={{ cursor: getResizeCursor('resize-bl', selection.rotation, selection.scaleX, selection.scaleY) }} />
                    <div onPointerDown={(e) => handleResizePointerDown(e, 'resize-br')} className="absolute -bottom-3 -right-3 w-6 h-6 bg-white border-2 border-[#007AFF] rounded shadow-lg z-40 cursor-nwse-resize pointer-events-auto" style={{ cursor: getResizeCursor('resize-br', selection.rotation, selection.scaleX, selection.scaleY) }} />

                    {/* Middle Edge Handles */}
                    <div onPointerDown={(e) => handleResizePointerDown(e, 'resize-l')} className="absolute top-1/2 -translate-y-1/2 -left-3 w-6 h-6 bg-white border-2 border-[#007AFF] rounded shadow-lg z-40 cursor-ew-resize pointer-events-auto" style={{ cursor: getResizeCursor('resize-l', selection.rotation, selection.scaleX, selection.scaleY) }} />
                    <div onPointerDown={(e) => handleResizePointerDown(e, 'resize-r')} className="absolute top-1/2 -translate-y-1/2 -right-3 w-6 h-6 bg-white border-2 border-[#007AFF] rounded shadow-lg z-40 cursor-ew-resize pointer-events-auto" style={{ cursor: getResizeCursor('resize-r', selection.rotation, selection.scaleX, selection.scaleY) }} />

                    {/* Interactive Manual Rotation Handle - Always visible, unblocked and prominent at top */}
                    <div 
                        className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none z-[270]" 
                        style={{ transform: 'translateY(-100%)' }}
                    >
                        <motion.div 
                            onPointerDown={handleRotatePointerDown}
                            whileHover={{ scale: 1.15, backgroundColor: "#eff6ff" }}
                            whileTap={{ scale: 0.95 }}
                            title="Drag to Rotate (Manual Rotation Handle)"
                            className="w-9 h-9 rounded-full bg-white border-2 border-[#007AFF] flex items-center justify-center text-[#007AFF] shadow-2xl cursor-grab active:cursor-grabbing pointer-events-auto transition-transform hover:shadow-[0_0_15px_rgba(0,122,255,0.6)]"
                        >
                            <Icons.RotateCw size={19} className="pointer-events-none" />
                        </motion.div>
                        <div className="w-0.5 h-10 bg-[#007AFF]"></div>
                    </div>

                    {/* Anchor Point */}
                    <motion.div 
                        ref={anchorPointRef}
                        onPointerDown={handleAnchorPointerDown}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        whileHover={{ scale: 1.2, boxShadow: "0 0 15px rgba(255, 59, 48, 0.4)" }}
                        whileTap={{ scale: 0.9 }}
                        className="absolute w-6 h-6 rounded-full bg-white border-2 border-[#FF3B30] flex items-center justify-center text-[#FF3B30] shadow-xl z-50 cursor-crosshair transition-colors hover:bg-red-50 pointer-events-auto"
                        style={{
                            left: selection.anchorX ?? selection.width / 2,
                            top: selection.anchorY ?? selection.height / 2,
                            transform: 'translate(-50%, -50%)'
                        }}
                    >
                        <motion.div 
                            animate={{ 
                                scale: [1, 1.2, 1],
                            }}
                            transition={{ 
                                duration: 2, 
                                repeat: Infinity,
                                ease: "easeInOut"
                            }}
                            className="w-1.5 h-1.5 rounded-full bg-[#FF3B30]" 
                        />
                    </motion.div>
                </div>
            )}
            
            {tool === 'select' && isCreatingSelection && (
                 <div ref={marqueeRef} className="absolute border-2 border-dashed border-red-500 bg-red-500/20 pointer-events-none z-[200]" />
            )}

            {tool === 'lasso' && isCreatingSelection && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-[200] overflow-visible">
                    <polyline
                        points={lassoPoints.current.map(p => `${p.x},${p.y}`).join(' ')}
                        fill="rgba(255, 59, 48, 0.2)"
                        stroke="#FF3B30"
                        strokeWidth="2"
                        strokeDasharray="4 4"
                    />
                </svg>
            )}

            {textInput && (
                <input
                    ref={textInputRef}
                    type="text"
                    value={textInput.value}
                    onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
                    onKeyDown={(e) => { if(e.key === 'Enter') commitText(); }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute z-[200] bg-transparent border-none outline-none p-0 m-0"
                    style={{ 
                        left: textInput.x, 
                        top: textInput.y, 
                        color: color, 
                        fontSize: `${Math.max(12, strokeWidth)}px`, 
                        fontFamily: textToolFont,
                        fontWeight: 'bold', 
                        minWidth: '20px' 
                    }}
                    placeholder={t('canvas.typePlaceholder')}
                    autoFocus
                />
            )}

            {/* Visual Ruler HUD Overlay */}
            {rulerHUD && (
                <>
                    <svg 
                        className="absolute inset-0 pointer-events-none z-[190] overflow-visible"
                        width={canvasWidth}
                        height={canvasHeight}
                        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
                    >
                        {/* Guideline path */}
                        <line 
                            x1={rulerHUD.startX} 
                            y1={rulerHUD.startY} 
                            x2={rulerHUD.currentX} 
                            y2={rulerHUD.currentY} 
                            stroke={rulerHUD.isSnapped ? "#34C759" : "#007AFF"} 
                            strokeWidth={Math.max(1.5, Math.min(4, strokeWidth / 2))} 
                            strokeDasharray="5 3" 
                        />
                        
                        {/* Start Anchor */}
                        <circle 
                            cx={rulerHUD.startX} 
                            cy={rulerHUD.startY} 
                            r={Math.max(4, Math.min(8, strokeWidth / 2 + 2))} 
                            fill="#007AFF" 
                            stroke="#ffffff" 
                            strokeWidth="2" 
                        />

                        {/* End Anchor */}
                        <circle 
                            cx={rulerHUD.currentX} 
                            cy={rulerHUD.currentY} 
                            r={Math.max(5, Math.min(9, strokeWidth / 2 + 3))} 
                            fill={rulerHUD.isSnapped ? "#34C759" : "#007AFF"} 
                            stroke="#ffffff" 
                            strokeWidth="2" 
                        />

                        {/* Metric Tick Marks along the ruler line */}
                        {rulerHUD.length > 25 && (() => {
                            const numTicks = Math.min(40, Math.floor(rulerHUD.length / 25));
                            const rad = Math.atan2(rulerHUD.currentY - rulerHUD.startY, rulerHUD.currentX - rulerHUD.startX);
                            const perpX = Math.cos(rad + Math.PI / 2);
                            const perpY = Math.sin(rad + Math.PI / 2);
                            const ticks = [];
                            for (let i = 1; i <= numTicks; i++) {
                                const t = (i * 25) / rulerHUD.length;
                                if (t >= 0.98) break;
                                const tx = rulerHUD.startX + (rulerHUD.currentX - rulerHUD.startX) * t;
                                const ty = rulerHUD.startY + (rulerHUD.currentY - rulerHUD.startY) * t;
                                const tickLen = (i % 4 === 0) ? 7 : 3.5;
                                ticks.push(
                                    <line
                                        key={i}
                                        x1={tx - perpX * tickLen}
                                        y1={ty - perpY * tickLen}
                                        x2={tx + perpX * tickLen}
                                        y2={ty + perpY * tickLen}
                                        stroke={rulerHUD.isSnapped ? "rgba(52, 199, 89, 0.85)" : "rgba(255, 255, 255, 0.75)"}
                                        strokeWidth="1.5"
                                    />
                                );
                            }
                            return ticks;
                        })()}
                    </svg>

                    {/* Floating Ruler Measurement Badge */}
                    <div 
                        className="absolute pointer-events-none z-[195] -translate-x-1/2 -translate-y-full mb-3 select-none"
                        style={{
                            left: `${(rulerHUD.startX + rulerHUD.currentX) / 2}px`,
                            top: `${(rulerHUD.startY + rulerHUD.currentY) / 2 - 14}px`
                        }}
                    >
                        <div className="bg-[#121214]/95 text-white text-[11px] font-mono font-bold px-2.5 py-1.5 rounded-xl border border-white/20 shadow-2xl flex items-center gap-2 backdrop-blur-md">
                            <Icons.Ruler size={13} className={rulerHUD.isSnapped ? "text-emerald-400" : "text-blue-400"} />
                            <span className="text-gray-200">{rulerHUD.length}px</span>
                            <span className="text-gray-500">•</span>
                            <span className={rulerHUD.isSnapped ? "text-emerald-400 font-bold" : "text-blue-300"}>
                                {rulerHUD.angle}°
                                {rulerHUD.isSnapped && (
                                    <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-emerald-500/25 text-emerald-300 uppercase tracking-wider">
                                        Snap
                                    </span>
                                )}
                            </span>
                        </div>
                    </div>
                </>
            )}
        </div>
        
        <div className="absolute top-4 left-4 flex items-center gap-2 z-[120] select-none">
            <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={onToggleCameraMode}
                className={`p-2 rounded-xl backdrop-blur-md border transition-all flex items-center gap-2 shadow-lg ${cameraMode ? 'bg-[var(--accent-color)] border-[var(--accent-color)] text-white shadow-[0_0_15px_rgba(var(--accent-rgb),0.5)]' : 'bg-black/60 border-white/10 text-white hover:bg-black/80'}`}
                title={cameraMode ? t('canvas.exitCamera') : t('canvas.enterCamera')}
            >
                <Icons.Camera size={16} />
                <span className="text-xs font-bold hidden sm:inline">{cameraMode ? t('canvas.cameraOn') : t('canvas.cameraOff')}</span>
            </motion.button>
            
            {/* Interactive Canvas HUD */}
            <div className="bg-black/70 text-white text-xs px-2 py-1 rounded-xl backdrop-blur-md border border-white/10 flex items-center gap-1.5 shadow-xl">
                <button
                    onClick={() => {
                        transform.current.scale = Math.max(transform.current.scale / 1.2, 0.1);
                        updateTransformStyle();
                    }}
                    className="p-1 hover:bg-white/20 rounded-lg transition-colors text-gray-300 hover:text-white"
                    title="Zoom Out (-)"
                >
                    <Icons.Minus size={13} />
                </button>
                <button
                    onClick={() => {
                        transform.current = { scale: 1, x: 0, y: 0, rotation: 0 };
                        updateTransformStyle();
                    }}
                    className="px-1.5 py-0.5 hover:bg-white/20 rounded-md font-mono text-[11px] font-bold text-gray-200 hover:text-white transition-colors"
                    title="Reset Zoom to 100%"
                >
                    {Math.round(transform.current.scale * 100)}%
                </button>
                <button
                    onClick={() => {
                        transform.current.scale = Math.min(transform.current.scale * 1.2, 10);
                        updateTransformStyle();
                    }}
                    className="p-1 hover:bg-white/20 rounded-lg transition-colors text-gray-300 hover:text-white"
                    title="Zoom In (+)"
                >
                    <Icons.Plus size={13} />
                </button>
                <div className="w-px h-3 bg-white/20 mx-0.5" />
                <span className="text-[10px] text-gray-400 font-mono hidden md:inline px-1">
                    {canvasWidth}×{canvasHeight}px
                </span>
            </div>
        </div>

        {/* Floating Mobile/Touch-Friendly Selection Actions Dock */}
        {selection && (
            <div 
                data-interactive="true"
                onPointerDown={(e) => { e.stopPropagation(); }}
                onPointerUp={(e) => { e.stopPropagation(); }}
                onMouseDown={(e) => { e.stopPropagation(); }}
                onTouchStart={(e) => { e.stopPropagation(); }}
                onTouchEnd={(e) => { e.stopPropagation(); }}
                className="absolute top-4 right-4 flex items-center gap-2 z-[260] bg-black/85 p-1.5 rounded-xl border border-white/25 shadow-2xl backdrop-blur-md select-none"
            >
                {/* Opacity Slider in Dock */}
                <div 
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-white text-xs border border-white/15 select-none"
                    title="Selection Opacity (fade active selection in real-time)"
                    data-interactive="true"
                    onPointerDown={(e) => { e.stopPropagation(); }}
                    onPointerUp={(e) => { e.stopPropagation(); }}
                    onMouseDown={(e) => { e.stopPropagation(); }}
                    onTouchStart={(e) => { e.stopPropagation(); }}
                    onTouchEnd={(e) => { e.stopPropagation(); }}
                >
                    <Icons.SlidersHorizontal size={12} className="text-blue-400 shrink-0" />
                    <span className="text-[10px] font-semibold text-gray-300">Opacity</span>
                    <input 
                        type="range"
                        min="0"
                        max="100"
                        data-interactive="true"
                        value={Math.round((selection.opacity !== undefined ? selection.opacity : 1) * 100)}
                        onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value))) / 100;
                            handleSelectionOpacityChange(val);
                        }}
                        onInput={(e) => {
                            const val = Math.max(0, Math.min(100, Number((e.target as HTMLInputElement).value))) / 100;
                            if (selectionCanvasRef.current) {
                                selectionCanvasRef.current.style.opacity = String(val);
                            }
                        }}
                        className="w-16 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-[#007AFF]"
                    />
                    <span className="text-[10px] font-mono font-bold text-blue-300 min-w-[28px] text-right">
                        {Math.round((selection.opacity !== undefined ? selection.opacity : 1) * 100)}%
                    </span>
                </div>
                <button
                    type="button"
                    data-interactive="true"
                    onPointerDown={(e) => { e.stopPropagation(); }}
                    onPointerUp={(e) => { e.stopPropagation(); }}
                    onMouseDown={(e) => { e.stopPropagation(); }}
                    onTouchStart={(e) => { e.stopPropagation(); }}
                    onTouchEnd={(e) => { e.stopPropagation(); }}
                    onClick={handleRotate90SelectionAction}
                    className="bg-blue-600/80 hover:bg-blue-500 active:scale-95 text-white px-2 py-1.5 rounded-lg text-xs font-bold shadow flex items-center gap-1 transition-all cursor-pointer border border-blue-400/30"
                    title="Rotate 90° Clockwise"
                >
                    <Icons.RotateCw size={13} />
                    <span>{Math.round((((selection.rotation || 0) % 360) + 360) % 360)}°</span>
                </button>
                {selection.selectionType === 'wand' && (
                    <button
                        type="button"
                        data-interactive="true"
                        onPointerDown={(e) => { e.stopPropagation(); }}
                        onPointerUp={(e) => { e.stopPropagation(); }}
                        onMouseDown={(e) => { e.stopPropagation(); }}
                        onTouchStart={(e) => { e.stopPropagation(); }}
                        onTouchEnd={(e) => { e.stopPropagation(); }}
                        onClick={handlePasteIntoWandGapAction}
                        className="bg-indigo-600/80 hover:bg-indigo-500 active:scale-95 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold shadow flex items-center gap-1.5 transition-all cursor-pointer border border-indigo-400/30"
                        title="Paste image into wand gap(s) from clipboard or file (Ctrl+V)"
                    >
                        <Icons.Clipboard size={13} className="text-indigo-200" />
                        <span>Paste into Gap</span>
                    </button>
                )}
                <button
                    type="button"
                    data-interactive="true"
                    onPointerDown={(e) => { e.stopPropagation(); }}
                    onPointerUp={(e) => { e.stopPropagation(); }}
                    onMouseDown={(e) => { e.stopPropagation(); }}
                    onTouchStart={(e) => { e.stopPropagation(); }}
                    onTouchEnd={(e) => { e.stopPropagation(); }}
                    onClick={handleCommitSelectionAction}
                    className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow flex items-center gap-1.5 transition-all cursor-pointer border border-emerald-400/30"
                    title={t('canvas.commit')}
                >
                    <Icons.Check size={14} />
                    <span>Commit</span>
                </button>
                {onSelectionMakeSymbol && (
                    <button
                        type="button"
                        data-interactive="true"
                        onPointerDown={(e) => { e.stopPropagation(); }}
                        onPointerUp={(e) => { e.stopPropagation(); }}
                        onMouseDown={(e) => { e.stopPropagation(); }}
                        onTouchStart={(e) => { e.stopPropagation(); }}
                        onTouchEnd={(e) => { e.stopPropagation(); }}
                        onClick={handleMakeSymbolSelectionAction}
                        className="bg-amber-500 hover:bg-amber-400 active:scale-95 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow flex items-center gap-1.5 transition-all border border-amber-300/30 cursor-pointer"
                        title="Convert Selection to Symbol"
                    >
                        <Icons.Box size={14} />
                        <span className="font-extrabold uppercase tracking-tight text-[10px]">Make Symbol</span>
                    </button>
                )}
                <button
                    type="button"
                    data-interactive="true"
                    onPointerDown={(e) => { e.stopPropagation(); }}
                    onPointerUp={(e) => { e.stopPropagation(); }}
                    onMouseDown={(e) => { e.stopPropagation(); }}
                    onTouchStart={(e) => { e.stopPropagation(); }}
                    onTouchEnd={(e) => { e.stopPropagation(); }}
                    onClick={handleDeleteSelectionAction}
                    className="bg-red-600 hover:bg-red-500 active:scale-95 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow flex items-center gap-1.5 transition-all cursor-pointer border border-red-400/30"
                    title={t('canvas.delete')}
                >
                    <Icons.Trash2 size={14} />
                    <span>Delete</span>
                </button>
            </div>
        )}

        {/* Pan Sliders */}
        {deviceType !== 'mobile' && (
          <>
            <div 
                className="absolute bottom-4 left-1/2 -translate-x-1/2 w-1/2 flex items-center gap-2 bg-black/30 backdrop-blur-sm p-2 rounded-full z-[120]"
                onPointerDown={(e) => e.stopPropagation()}
            >
                <span className="text-[10px] text-white/50 font-bold uppercase tracking-wider">X</span>
                <input 
                    type="range" 
                    min="-2000" 
                    max="2000" 
                    step="1"
                    value={transform.current.x}
                    onChange={(e) => {
                        transform.current.x = parseInt(e.target.value);
                        updateTransformStyle();
                    }}
                    className="flex-1 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-[var(--accent-color)]"
                />
            </div>
            <div 
                className="absolute right-4 top-1/2 -translate-y-1/2 h-1/2 flex flex-col items-center gap-2 bg-black/30 backdrop-blur-sm p-2 rounded-full z-[120]"
                onPointerDown={(e) => e.stopPropagation()}
            >
                <span className="text-[10px] text-white/50 font-bold uppercase tracking-wider">Y</span>
                <input 
                    type="range" 
                    min="-2000" 
                    max="2000" 
                    step="1"
                    value={transform.current.y}
                    onChange={(e) => {
                        transform.current.y = parseInt(e.target.value);
                        updateTransformStyle();
                    }}
                    className="h-full w-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-[var(--accent-color)] [writing-mode:vertical-lr] direction-rtl"
                    style={{ WebkitAppearance: 'slider-vertical' } as any}
                />
            </div>
          </>
        )}
        <input 
            type="file" 
            ref={wandFileInputRef} 
            accept="image/*" 
            className="hidden" 
            onChange={handleWandFileInputChange} 
        />
    </div>
  );
});