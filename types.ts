
export type WorkspaceMode = 'classic' | 'adobe-animate';

export type SymmetryMode = 'none' | 'horizontal' | 'vertical';

export type ToolType = 'pen' | 'eraser' | 'fill' | 'select' | 'lasso' | 'wand' | 'shape' | 'text' | 'eyedropper' | 'motionPath';

export type BrushType = 'pen' | 'marker' | 'highlighter' | 'spray' | 'pixel' | 'watercolor' | 'oil' | 'calligraphy';

export type ShapeType = 'rectangle' | 'circle' | 'half-circle' | 'line' | 'triangle' | 'diamond' | 'pentagon' | 'hexagon' | 'octagon' | 'star' | 'heart' | 'cross' | 'trapezoid' | 'arrow' | 'speech-bubble' | 'cloud' | 'ring';

export interface MotionPath {
  id: string;
  points: Point[];
  targetLayerId: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface BackpackItem {
  id: string;
  dataUrl: string;
  createdAt: number;
  name?: string;
  category?: 'characters' | 'props' | 'mouths' | 'faces' | 'vfx' | 'bubbles' | 'uncategorized' | string;
  tags?: string[];
  width?: number;
  height?: number;
  colorBadge?: string;
  isFavorite?: boolean;
}

export interface LayerFolder {
  id: string;
  name: string;
  isExpanded: boolean;
  isVisible: boolean;
  isLocked: boolean;
  color?: string; // Color badge
}

export type CssBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity'
  | 'plus-lighter';

export type LayerBlendMode = GlobalCompositeOperation | CssBlendMode;

export interface Layer {
  id: string;
  name: string;
  isVisible: boolean;
  isLocked: boolean;
  opacity: number; // 0 to 1
  blendMode: LayerBlendMode;
  folderId?: string | null; // Id of parent LayerFolder
}

export interface Frame {
  id: string;
  layers: Record<string, string>; // Maps layerId to dataUrl
  thumbnailUrl?: string; // Cached composite image for timeline
  durationMultiplier?: number; // Multiplier for frame duration (default 1)
  background?: BackgroundSettings;
  backgroundImage?: string | null;
  script?: string; // Custom frame-specific action script (like in Macromedia Flash)
  label?: string; // Frame marker / label name
  colorTag?: string; // Frame color tag (e.g. #FF3B30, #34C759, etc.)
}

export interface AudioTrack {
  id: string;
  url: string;
  name: string;
  color: string; // For UI visualization
  volume: number;
  startTime: number; // Start time in seconds relative to the timeline
  duration: number;  // Duration in seconds to play
  offset: number;    // Offset in seconds from the start of the original file
  fadeIn?: number;   // Fade in duration in seconds
  fadeOut?: number;  // Fade out duration in seconds
}

// Selection state
export interface SelectionState {
  actorId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string; // The image content
  rotation: number; // degrees
  scaleX: number; // 1 or -1
  scaleY: number; // 1 or -1
  anchorX?: number; // relative to selection x
  anchorY?: number; // relative to selection y
  type?: 'text' | 'image';
  selectionType?: 'rectangle' | 'lasso' | 'wand';
  maskUrl?: string;
  originX?: number;
  originY?: number;
  gapCount?: number;
  opacity?: number;
  textData?: {
    text: string;
    font: string;
    color: string;
    fontSize: number;
    bold?: boolean;
    italic?: boolean;
  };
}

export interface OnionSkinSettings {
  beforeColor: string;
  afterColor: string;
  beforeOpacity: number;
  afterOpacity: number;
  numBefore: number;
  numAfter: number;
}

export interface Shortcuts {
  selectTool: string;
  lassoTool: string;
  wandTool: string;
  penTool: string;
  eraserTool: string;
  fillTool: string;
  shapeTool: string;
  textTool: string;
  playPause: string;
  nextFrame: string;
  prevFrame: string;
  addFrame: string;
  deleteFrame: string;
  undo: string;
  redo: string;
}

export interface BackgroundSettings {
  type: 'color' | 'gradient3';
  color: string;
  gradientColors?: [string, string, string];
}

export interface Actor {
  id: string;
  name: string; // Used in scripts as the variable name
  dataUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  scripts: string; // Custom JS for this actor
  targetFrame?: number; // The specific frame index this actor belongs to (if any)
  isAnimated?: boolean;
  symbolFrames?: Frame[];
  symbolLayers?: Layer[];
  symbolLayerFolders?: LayerFolder[];
  symbolFps?: number;
  symbolId?: string; // Links this canvas instance to the library symbol
}

export interface SavedSymbol {
  id: string;
  name: string;
  dataUrl: string;
  scripts: string;
  createdAt: number;
  isAnimated?: boolean;
  symbolFrames?: Frame[];
  symbolLayers?: Layer[];
  symbolLayerFolders?: LayerFolder[];
  symbolFps?: number;
}

export interface AppState {
  frames: Frame[];
  currentFrameIndex: number;
  isPlaying: boolean;
  fps: number;
  tool: ToolType;
  color: string;
  strokeWidth: number;
  onionSkin: boolean;
  onionSkinSettings: OnionSkinSettings;
  fillOpacity: number;
  fillTolerance: number;
  smoothing: number;
  background: BackgroundSettings;
  motionPaths: MotionPath[];
}

export type TweenType = 'motion' | 'shape' | 'classic';

export interface TweenOptions {
  type: TweenType;
  numFrames: number;
  easing: string;
  includeOnionSkin: boolean;
  // Motion Tween options
  interpolatePosition?: boolean;
  interpolateScale?: boolean;
  interpolateRotation?: boolean;
  motionBlur?: boolean;
  motionBlurStrength?: number;
  motionBlurSamples?: number;
  motionBlurShutterAngle?: number;
  // Shape Tween options
  shapeMorphMode?: 'contour' | 'dissolve' | 'liquify';
  shapeBlendColors?: boolean;
  shapeSoftness?: number; // 0 (sharp vector) to 10 (soft edge)
  // Classic Tween options
  classicArc?: 'straight' | 'arc-up' | 'arc-down' | 's-curve';
  classicAnchor?: 'center' | 'top-left' | 'top-center' | 'bottom-center' | 'custom';
  classicSpinCount?: number; // 0, 1, 2, -1, -2 (turns)
  classicColorTint?: boolean;
  classicEaseAmount?: number; // -100 to 100
}

export interface ProjectFolder {
    id: string;
    name: string;
    color?: string;
    createdAt: number;
}

export interface ProjectMeta {
    id: string;
    name: string;
    lastModified: number;
    thumbnailUrl: string;
    type?: 'animation' | 'painting' | 'game';
    folderId?: string | null;
    frameCount?: number;
    gameTemplate?: 'quiz' | 'empty';
}

export type TouchButtonColor = 'red' | 'blue' | 'green' | 'amber' | 'purple' | 'cyan' | 'gray';

export interface TouchButtonConfig {
  id: string;
  label: string;          // Button text displayed on screen, e.g. "SPACE", "E", "DASH", "JUMP"
  key: string;            // The key character/name sent on press, e.g. " ", "e", "Shift", "Enter", "w"
  code?: string;          // Keyboard event code, e.g. "Space", "KeyE"
  color?: TouchButtonColor;
  size?: 'sm' | 'md' | 'lg';
  position?: 'right' | 'left' | 'center';
}

export const DEFAULT_TOUCH_BUTTONS: TouchButtonConfig[] = [
  { id: 'btn-b', label: 'B', key: 'b', code: 'KeyB', color: 'red', size: 'md', position: 'right' },
  { id: 'btn-a', label: 'A', key: ' ', code: 'Space', color: 'red', size: 'lg', position: 'right' },
];

export interface ProjectData {
    id: string;
    name: string;
    lastModified: number;
    thumbnailUrl: string;
    type?: 'animation' | 'painting' | 'game';
    folderId?: string | null;
    canvasSize: { width: number; height: number };
    background: BackgroundSettings;
    backgroundImage: string | null;
    layers: Layer[];
    layerFolders?: LayerFolder[];
    frames: Frame[];
    fps: number;
    audioTracks: AudioTrack[];
    motionPaths: MotionPath[];
    onionSkinSettings?: OnionSkinSettings;
    actors?: Actor[]; // New: interactive symbols on canvas
    projectSymbols?: SavedSymbol[]; // New: persistent symbol library
    projectScript?: string; // New: global project script
    touchButtons?: TouchButtonConfig[]; // Customizable virtual touchpad buttons
    gameTemplate?: 'quiz' | 'empty';
}
