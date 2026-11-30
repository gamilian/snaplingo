export interface LogicalRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PhysicalRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface MonitorSnapshotView {
  id: string;
  logical_bounds: LogicalRect;
  physical_bounds: PhysicalRect;
  scale_factor: number;
  image_base64: string;
  image_url?: string;
}

export interface CapturedCursorView {
  logical_position: Point;
  hotspot: Point;
  image_width: number;
  image_height: number;
  scale_factor: number;
  image_base64: string;
}

export interface CaptureSessionView {
  id: string;
  monitors: MonitorSnapshotView[];
  output_pixel_scale?: number | null;
  candidates: CaptureCandidateView[];
  captured_cursor?: CapturedCursorView | null;
}

export type CaptureCandidateKind = 'monitor' | 'window' | 'control';

export interface CaptureCandidateView {
  id: string;
  kind: CaptureCandidateKind;
  rect: LogicalRect;
  priority: number;
}

export interface PinnedImageView {
  id: string;
  image_base64: string;
  width: number;
  height: number;
  source_text?: string | null;
}

export const CAPTURE_MODES = [
  'screenshot',
  'screenshot-copy',
  'screenshot-ocr',
  'silent-screenshot-ocr',
  'screenshot-translate',
] as const;

export type CaptureMode = (typeof CAPTURE_MODES)[number];

export function isCaptureMode(value: unknown): value is CaptureMode {
  return typeof value === 'string' && CAPTURE_MODES.includes(value as CaptureMode);
}

export interface CaptureLaunch {
  mode: CaptureMode;
  sessionId?: string;
}

export type ArrowKey = 'ArrowUp' | 'ArrowRight' | 'ArrowDown' | 'ArrowLeft';

export interface OcrResult {
  text: string;
  confidence: number | null;
  lines?: OcrLine[];
  detected_language?: string | null;
  provider_id?: string | null;
}

interface OcrLine {
  text: string;
  confidence: number | null;
  bounding_box: OcrBoundingBox | null;
}

interface OcrBoundingBox {
  /** Normalized coordinates with an origin at the image's lower-left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RectangleAnnotationCommand {
  type: 'rectangle';
  rect: LogicalRect;
  color: [number, number, number, number];
  stroke_width: number;
  filled: boolean;
  corner_radius?: number;
}

interface EllipseAnnotationCommand {
  type: 'ellipse';
  rect: LogicalRect;
  color: [number, number, number, number];
  stroke_width: number;
  filled: boolean;
}

export interface ArrowAnnotationCommand {
  type: 'arrow';
  start: Point;
  end: Point;
  color: [number, number, number, number];
  stroke_width: number;
  control1?: Point;
  control2?: Point;
}

interface LineAnnotationCommand {
  type: 'line';
  start: Point;
  end: Point;
  color: [number, number, number, number];
  stroke_width: number;
}

interface FreehandAnnotationCommand {
  type: 'freehand';
  points: Point[];
  color: [number, number, number, number];
  stroke_width: number;
}

interface HighlightAnnotationCommand {
  type: 'highlight';
  points: Point[];
  color: [number, number, number, number];
  stroke_width: number;
}

interface MosaicAnnotationCommand {
  type: 'mosaic';
  points: Point[];
  stroke_width: number;
  block_size: number;
}

interface EraserAnnotationCommand {
  type: 'eraser';
  points: Point[];
  stroke_width: number;
}

export interface TextAnnotationCommand {
  type: 'text';
  position: Point;
  text: string;
  color: [number, number, number, number];
  font_size: number;
  font_family?: string;
  bold?: boolean;
  italic?: boolean;
}

interface RegionHighlightAnnotationCommand {
  type: 'region-highlight';
  rect: LogicalRect;
  color: [number, number, number, number];
  corner_radius?: number;
}

export interface BlurAnnotationCommand {
  type: 'blur';
  points: Point[];
  stroke_width: number;
  radius: number;
}

interface SpotlightAnnotationCommand {
  type: 'spotlight';
  rect: LogicalRect;
  corner_radius?: number;
}

export type AnnotationCommand =
  | RectangleAnnotationCommand
  | EllipseAnnotationCommand
  | ArrowAnnotationCommand
  | LineAnnotationCommand
  | FreehandAnnotationCommand
  | HighlightAnnotationCommand
  | MosaicAnnotationCommand
  | EraserAnnotationCommand
  | TextAnnotationCommand
  | RegionHighlightAnnotationCommand
  | BlurAnnotationCommand
  | SpotlightAnnotationCommand;
