import type { ComponentType, SVGProps } from 'react';
import {
  RectangleIcon,
  EllipseIcon,
  PenIcon,
  TextIcon,
  HighlightIcon,
  MosaicIcon,
  BlurIcon,
  EraserIcon,
  SpotlightIcon,
  ScrollingIcon,
} from './InterfaceIcons';

const toolIcons: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  rectangle: RectangleIcon,
  ellipse: EllipseIcon,
  pen: PenIcon,
  text: TextIcon,
  highlight: HighlightIcon,
  mosaic: MosaicIcon,
  blur: BlurIcon,
  eraser: EraserIcon,
  spotlight: SpotlightIcon,
  scrolling: ScrollingIcon,
};

export function AnnotationToolIcon({ tool }: { tool: string }) {
  const Icon = toolIcons[tool];
  if (Icon) return <Icon />;

  // Unselected arrow and line keep their existing geometry and stroke.
  const paths: Record<string, string> = {
    arrow: 'm5.5 18.5 13-13M11.8 5.5h6.7v6.7',
    line: 'm5.5 18.5 13-13',
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {paths[tool] && <path d={paths[tool]} />}
  </svg>;
}
