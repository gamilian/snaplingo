import { sampleCanvasColor } from '../shared/imageSampling';
import { CloseIcon, CopyIcon, RetryIcon, SaveIcon } from '../../components/common/WindowIcons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSettingsConfigStore } from '../../stores/settingsConfigStore';
import type { PinnedImageView } from '../../domain/capture';
import type { PinnedImageRuntime } from '../../application/pinned-image/runtime';
import { isPinBorderShortcut } from '../../application/pinned-image/borderShortcut';
import {
  PinnedImageRuntimeProvider,
  usePinnedImageRuntime,
} from './runtimeContext';
import {
  PINNED_DOCK_HEIGHT,
  getPinnedContextMenuPosition,
  getPinnedDisplaySize,
  getPinnedImagePointFromPointer,
  getPinnedKeyboardMoveDelta,
  getPinnedKeyboardOpacityAction,
  getPinnedKeyboardToolbarAction,
  getPinnedKeyboardTransformAction,
  getPinnedKeyboardVisualFilterAction,
  getPinnedKeyboardZoomAction,
  getPinnedOpacityFromWheel,
  getPinnedOpacityPreset,
  getPinnedThumbnailDisplaySize,
  getPinnedTransformStyle,
  getPinnedVisualFilterStyle,
  getPinnedZoomFromWheel,
  getPinnedZoomFromWheelDelta,
  isClosePinnedImageDoubleClick,
  isPinnedMagnifierShortcut,
  isResetPinnedImagePointer,
  isTogglePinnedThumbnailModeDoubleClick,
  nextPinnedTransform,
  nextPinnedVisualFilter,
  createDefaultPinnedTransform,
  createDefaultPinnedVisualFilter,
} from '../../application/pinned-image/model';
import {
  colorSampleToClipboardText,
  isColorSampleCopyShortcut,
  isColorSampleFormatToggleShortcut,
  type ColorSample,
  type ColorSampleFormat,
} from '../../application/image-inspection/colorSampler';
import {
  getMagnifierImageStyle,
  getMagnifierPosition,
} from '../../application/image-inspection/magnifier';
import {
  isClosePinnedImageShortcut,
  isCopyPinnedImageShortcut,
  isCopyPinnedTextShortcut,
  isDestroyPinnedImageShortcut,
  isOpenPinnedPreferencesShortcut,
  isQuickSavePinnedImageShortcut,
  isReplacePinnedImageShortcut,
  isSavePinnedImageShortcut,
} from '../../application/pinned-image/input';
import { useLocalizedText } from '../useLocalizedText';

const PIN_CONTEXT_MENU_SIZE = { width: 184, height: 428 };
const PIN_MAGNIFIER_SIZE = { width: 160, height: 112 };
const PIN_MAGNIFIER_GAP = 14;
const PIN_MAGNIFIER_ZOOM = 8;

function readPinnedImageId(search: string) {
  const params = new URLSearchParams(search);
  if (params.get('window') !== 'pin') return null;

  return params.get('imageId');
}

interface PinnedImageWindowProps {
  runtime: PinnedImageRuntime;
}

export function PinnedImageWindow({ runtime }: PinnedImageWindowProps) {
  return (
    <PinnedImageRuntimeProvider runtime={runtime}>
      <PinnedImageWindowContent />
    </PinnedImageRuntimeProvider>
  );
}

function PinnedImageWindowContent() {
  const tr = useLocalizedText();
  const runtime = usePinnedImageRuntime();
  const screenshotSavePath = useSettingsConfigStore(
    (state) => state.screenshot?.savePath,
  );
  const configuredPinOpacity = useSettingsConfigStore(
    (state) => state.screenshot?.pinOpacity,
  );
  const defaultPinOpacity = (configuredPinOpacity ?? 100) / 100;
  const pinShadow = useSettingsConfigStore(
    (state) => state.screenshot?.pinShadow ?? true,
  );
  const pinBorder = useSettingsConfigStore((state) => state.screenshot?.pinBorder ?? false);
  const pinBorderShortcut = useSettingsConfigStore((state) => state.screenshot?.pinBorderShortcut ?? 'b');
  const updateScreenshotSettings = useSettingsConfigStore((state) => state.updateScreenshotSettings);
  const [image, setImage] = useState<PinnedImageView | null>(null);
  const [zoom, setZoom] = useState(1);
  const [opacity, setOpacity] = useState(defaultPinOpacity);
  const hasAppliedConfiguredOpacityRef = useRef(configuredPinOpacity !== undefined);
  const [isThumbnailMode, setIsThumbnailMode] = useState(false);
  const [transform, setTransform] = useState(createDefaultPinnedTransform);
  const [visualFilter, setVisualFilter] = useState(createDefaultPinnedVisualFilter);
  const [contextMenuPosition, setContextMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const imageFrameRef = useRef<HTMLDivElement | null>(null);
  const cornerDrag = useRef<{ x: number; y: number; zoom: number; dx: number; dy: number } | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imagePointerPoint, setImagePointerPoint] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [viewportPointerPoint, setViewportPointerPoint] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [cursorColor, setCursorColor] = useState<ColorSample | null>(null);

  useEffect(() => {
    void runtime.setShadow(pinShadow);
  }, [pinShadow, runtime]);

  useEffect(() => {
    if (
      configuredPinOpacity === undefined ||
      hasAppliedConfiguredOpacityRef.current
    ) {
      return;
    }
    hasAppliedConfiguredOpacityRef.current = true;
    setOpacity(configuredPinOpacity / 100);
  }, [configuredPinOpacity]);
  const [colorSampleFormat, setColorSampleFormat] =
    useState<ColorSampleFormat>('hex');
  const [isMagnifierRequested, setIsMagnifierRequested] = useState(false);
  const [sampleCanvasVersion, setSampleCanvasVersion] = useState(0);
  const [isHoverToolbarForcedVisible, setIsHoverToolbarForcedVisible] =
    useState(true);
  const [error, setError] = useState<string | null>(null);
  const togglePinBorder = useCallback(() => {
    void updateScreenshotSettings({ pinBorder: !pinBorder }).catch((error) => setError(String(error)));
  }, [pinBorder, updateScreenshotSettings]);
  useEffect(() => {
    const handleBorderKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (isPinBorderShortcut(event, pinBorderShortcut)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        togglePinBorder();
      }
    };
    window.addEventListener('keydown', handleBorderKey);
    return () => window.removeEventListener('keydown', handleBorderKey);
  }, [togglePinBorder, pinBorderShortcut]);
  const imageFrameSize = useMemo(() => {
    if (!image) return null;

    return isThumbnailMode
      ? getPinnedThumbnailDisplaySize(image)
      : getPinnedDisplaySize(image, zoom);
  }, [image, isThumbnailMode, zoom]);

  const hideCurrentPinnedImage = useCallback(async () => {
    await runtime.close();
  }, [runtime]);

  const destroyCurrentPinnedImage = useCallback(async () => {
    await runtime.destroy();
  }, [runtime]);

  const destroyCurrentPinnedImageGroup = useCallback(async () => {
    try {
      await runtime.destroyGroup();
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  const closeAllPinnedImages = useCallback(async () => {
    try { await runtime.closeAll(); } catch (err) { setError(String(err)); }
  }, [runtime]);

  const hideCurrentPinnedImageGroup = useCallback(async () => {
    try {
      await runtime.hideGroup();
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  useEffect(() => {
    let disposed = false;

    runtime.load()
      .then((nextImage) => {
        if (!disposed && nextImage) {
          setImage(nextImage);
          void runtime.resize({ zoom: 1, transform: createDefaultPinnedTransform(), thumbnailMode: false });
        }
      })
      .catch((err) => {
        if (!disposed) {
          setError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      disposed = true;
    };
  }, [runtime]);

  useEffect(() => {
    sampleCanvasRef.current = null;
    setCursorColor(null);
    setSampleCanvasVersion((version) => version + 1);

    if (!image) return;

    let disposed = false;
    const imageElement = new Image();
    imageElement.onload = () => {
      if (disposed) return;

      const canvas = document.createElement('canvas');
      canvas.width = imageElement.naturalWidth;
      canvas.height = imageElement.naturalHeight;
      canvas.getContext('2d')?.drawImage(imageElement, 0, 0);
      sampleCanvasRef.current = canvas;
      setSampleCanvasVersion((version) => version + 1);
    };
    imageElement.src = `data:image/png;base64,${image.image_base64}`;

    return () => {
      disposed = true;
    };
  }, [image]);

  useEffect(() => {
    if (!imagePointerPoint || !imageFrameSize) {
      setCursorColor(null);
      return;
    }

    const canvas = sampleCanvasRef.current;
    if (!canvas) {
      setCursorColor(null);
      return;
    }

    setCursorColor(
      sampleCanvasColor(canvas, imagePointerPoint, imageFrameSize),
    );
  }, [imageFrameSize, imagePointerPoint, sampleCanvasVersion]);

  const copyCurrentColor = useCallback(async () => {
    if (!cursorColor) return;

    try {
      await runtime.copyColor(cursorColor, colorSampleFormat);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [colorSampleFormat, cursorColor, runtime]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      const toolbarAction = getPinnedKeyboardToolbarAction(
        event,
        isHoverToolbarForcedVisible,
      );
      if (toolbarAction === 'hide') {
        event.preventDefault();
        setIsHoverToolbarForcedVisible(false);
        return;
      }

      event.preventDefault();
      if (isDestroyPinnedImageShortcut(event)) {
        void destroyCurrentPinnedImage();
        return;
      }

      void hideCurrentPinnedImage();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    destroyCurrentPinnedImage,
    hideCurrentPinnedImage,
    isHoverToolbarForcedVisible,
  ]);

  const resizePinnedWindow = useCallback(
    async (
      nextZoom: number,
      nextTransform = transform,
      nextThumbnailMode = isThumbnailMode,
    ) => {
      await runtime.resize({
        zoom: nextZoom,
        transform: nextTransform,
        thumbnailMode: nextThumbnailMode,
      });
    },
    [isThumbnailMode, runtime, transform],
  );

  const resetPinnedSize = useCallback(() => {
    setZoom(1);
    setIsThumbnailMode(false);
    setContextMenuPosition(null);
    void resizePinnedWindow(1, transform, false);
  }, [resizePinnedWindow, transform]);

  const resetPinnedSizeAndOpacity = useCallback(() => {
    setZoom(1);
    setOpacity(defaultPinOpacity);
    setIsThumbnailMode(false);
    setContextMenuPosition(null);
    void resizePinnedWindow(1, transform, false);
  }, [defaultPinOpacity, resizePinnedWindow, transform]);

  const setPinnedOpacityPreset = useCallback((nextOpacity: number) => {
    setOpacity(getPinnedOpacityPreset(nextOpacity));
    setContextMenuPosition(null);
  }, []);

  const copyCurrentPinnedImage = useCallback(async () => {
    try {
      await runtime.copyImage();
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  const copyPinnedSourceText = useCallback(async () => {
    try {
      await runtime.copySourceText(image?.source_text);
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [image?.source_text, runtime]);

  const savePinnedImageAs = useCallback(async () => {
    try {
      await runtime.save();
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  const quickSavePinnedImageToDirectory = useCallback(async () => {
    try {
      await runtime.quickSave(screenshotSavePath);
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime, screenshotSavePath]);

  const openPreferencesWindow = useCallback(async () => {
    try {
      await runtime.openPreferences();
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  const replacePinnedFromClipboard = useCallback(async () => {
    try {
      const nextImage = await runtime.replaceFromClipboard();
      const nextTransform = createDefaultPinnedTransform();

      setImage(nextImage);
      setZoom(1);
      setIsThumbnailMode(false);
      setTransform(nextTransform);
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  const movePinnedToAnotherGroup = useCallback(async () => {
    try {
      await runtime.moveToNextGroup();
      setContextMenuPosition(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  const adjustPinnedZoom = useCallback(
    (wheelDirection: number) => {
      setIsThumbnailMode(false);
      setContextMenuPosition(null);
      setZoom((currentZoom) => {
        const nextZoom = getPinnedZoomFromWheel(currentZoom, wheelDirection);
        void resizePinnedWindow(nextZoom, transform, false);
        return nextZoom;
      });
    },
    [resizePinnedWindow, transform],
  );

  const handleWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    if (!image || contextMenuPosition || event.target instanceof Element && event.target.closest('.pin-dock-area')) return;
    event.preventDefault();
    setIsThumbnailMode(false);
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
    setZoom((currentZoom) => {
      const nextZoom = getPinnedZoomFromWheelDelta(currentZoom, delta);
      if (nextZoom !== currentZoom) {
        void resizePinnedWindow(nextZoom, transform, false);
      }
      return nextZoom;
    });
  }, [contextMenuPosition, image, resizePinnedWindow, transform]);

  const togglePinnedThumbnailMode = useCallback(() => {
    setContextMenuPosition(null);
    setIsThumbnailMode((currentThumbnailMode) => {
      const nextThumbnailMode = !currentThumbnailMode;
      void resizePinnedWindow(zoom, transform, nextThumbnailMode);
      return nextThumbnailMode;
    });
  }, [resizePinnedWindow, transform, zoom]);

  const movePinnedWindowByKeyboard = useCallback(
    async (delta: { x: number; y: number }) => {
      try {
        setContextMenuPosition(null);
        await runtime.moveBy(delta.x, delta.y);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [runtime],
  );

  const startPinnedWindowDrag = useCallback(async () => {
    try {
      await runtime.beginDrag();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [runtime]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (isPinnedMagnifierShortcut(event)) {
        event.preventDefault();
        setIsMagnifierRequested(true);
        return;
      }

      if (
        isMagnifierRequested &&
        cursorColor &&
        isColorSampleCopyShortcut(event)
      ) {
        event.preventDefault();
        void copyCurrentColor();
        return;
      }

      if (
        isMagnifierRequested &&
        cursorColor &&
        isColorSampleFormatToggleShortcut(event)
      ) {
        event.preventDefault();
        setColorSampleFormat((format) => (format === 'hex' ? 'rgb' : 'hex'));
        return;
      }

      if (isCopyPinnedTextShortcut(event, image?.source_text)) {
        event.preventDefault();
        void copyPinnedSourceText();
        return;
      }

      if (isCopyPinnedImageShortcut(event)) {
        event.preventDefault();
        void copyCurrentPinnedImage();
        return;
      }

      if (isSavePinnedImageShortcut(event)) {
        event.preventDefault();
        void savePinnedImageAs();
        return;
      }

      if (isQuickSavePinnedImageShortcut(event)) {
        event.preventDefault();
        void quickSavePinnedImageToDirectory();
        return;
      }

      if (isOpenPinnedPreferencesShortcut(event)) {
        event.preventDefault();
        void openPreferencesWindow();
        return;
      }

      if (isClosePinnedImageShortcut(event)) {
        event.preventDefault();
        void hideCurrentPinnedImage();
        return;
      }

      if (isReplacePinnedImageShortcut(event)) {
        event.preventDefault();
        void replacePinnedFromClipboard();
        return;
      }

      const toolbarAction = getPinnedKeyboardToolbarAction(
        event,
        isHoverToolbarForcedVisible,
      );
      if (toolbarAction === 'toggle') {
        event.preventDefault();
        setContextMenuPosition(null);
        setIsHoverToolbarForcedVisible((currentVisible) => !currentVisible);
        return;
      }

      const moveDelta = getPinnedKeyboardMoveDelta(event);
      if (moveDelta) {
        event.preventDefault();
        void movePinnedWindowByKeyboard(moveDelta);
        return;
      }

      const opacityAction = getPinnedKeyboardOpacityAction(event);
      if (opacityAction) {
        event.preventDefault();
        setContextMenuPosition(null);
        setOpacity((currentOpacity) =>
          getPinnedOpacityFromWheel(
            currentOpacity,
            opacityAction === 'increase' ? -1 : 1,
          ),
        );
        return;
      }

      const zoomAction = getPinnedKeyboardZoomAction(event);
      if (zoomAction) {
        event.preventDefault();
        if (zoomAction === 'reset') {
          resetPinnedSize();
        } else {
          adjustPinnedZoom(zoomAction === 'zoom-in' ? -1 : 1);
        }
        return;
      }

      const transformAction = getPinnedKeyboardTransformAction(event);
      if (transformAction) {
        event.preventDefault();
        setContextMenuPosition(null);
        setTransform((currentTransform) => {
          const nextTransform = nextPinnedTransform(
            currentTransform,
            transformAction,
          );
          void resizePinnedWindow(zoom, nextTransform, isThumbnailMode);
          return nextTransform;
        });
        return;
      }

      const visualFilterAction = getPinnedKeyboardVisualFilterAction(event);
      if (visualFilterAction) {
        event.preventDefault();
        setContextMenuPosition(null);
        setVisualFilter((currentFilter) =>
          nextPinnedVisualFilter(currentFilter, visualFilterAction),
        );
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Alt') {
        setIsMagnifierRequested(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    adjustPinnedZoom,
    copyCurrentColor,
    copyCurrentPinnedImage,
    copyPinnedSourceText,
    cursorColor,
    hideCurrentPinnedImage,
    image?.source_text,
    isMagnifierRequested,
    isHoverToolbarForcedVisible,
    isThumbnailMode,
    movePinnedWindowByKeyboard,
    openPreferencesWindow,
    quickSavePinnedImageToDirectory,
    replacePinnedFromClipboard,
    resetPinnedSize,
    resizePinnedWindow,
    savePinnedImageAs,
    startPinnedWindowDrag,
    image,
    zoom,
  ]);

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    setContextMenuPosition(
      getPinnedContextMenuPosition(
        { x: event.clientX, y: event.clientY },
        PIN_CONTEXT_MENU_SIZE,
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  };

  const handlePinnedImagePointerMove = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    const frame = imageFrameRef.current?.getBoundingClientRect();
    if (!frame) return;

    setViewportPointerPoint({ x: event.clientX, y: event.clientY });
    setImagePointerPoint(
      getPinnedImagePointFromPointer(
        { x: event.clientX, y: event.clientY },
        frame,
      ),
    );
  };

  const handlePinnedImagePointerLeave = () => {
    setViewportPointerPoint(null);
    setImagePointerPoint(null);
  };

  if (error) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-surface p-3 text-xs text-danger">
        {error}
      </div>
    );
  }

  const isMagnifierShown = Boolean(
    isMagnifierRequested &&
      image &&
      imageFrameSize &&
      imagePointerPoint &&
      viewportPointerPoint &&
      cursorColor,
  );
  const magnifierPosition =
    isMagnifierShown && viewportPointerPoint
      ? getMagnifierPosition(
          viewportPointerPoint,
          {
            x: 0,
            y: 0,
            width: window.innerWidth,
            height: window.innerHeight,
          },
          PIN_MAGNIFIER_SIZE,
          PIN_MAGNIFIER_GAP,
        )
      : null;
  const magnifierImageStyle =
    isMagnifierShown && image && imageFrameSize && imagePointerPoint
      ? getMagnifierImageStyle(
          image.image_base64,
          imagePointerPoint,
          imageFrameSize,
          PIN_MAGNIFIER_SIZE,
          PIN_MAGNIFIER_ZOOM,
        )
      : null;
  const colorText = cursorColor
    ? colorSampleToClipboardText(cursorColor, colorSampleFormat)
    : '';
  return (
    <div
      className="group relative h-screen w-screen overflow-hidden bg-transparent"
      onWheel={handleWheel}
      onContextMenu={handleContextMenu}
      onPointerDown={() => setContextMenuPosition(null)}
    >
      <div className="pin-image-area" style={{ bottom: PINNED_DOCK_HEIGHT }}>
      {image && imageFrameSize && (
        <div
          ref={imageFrameRef}
          className="absolute left-1/2 top-1/2"
          style={{
            width: `${imageFrameSize.width}px`,
            height: `${imageFrameSize.height}px`,
            transform: 'translate(-50%, -50%)',
          }}
          onPointerMove={handlePinnedImagePointerMove}
          onPointerLeave={handlePinnedImagePointerLeave}
        >
          <img
            src={`data:image/png;base64,${image.image_base64}`}
            className="h-full w-full object-fill"
            style={{
              opacity,
              filter: getPinnedVisualFilterStyle(visualFilter),
              transform: getPinnedTransformStyle(transform),
            }}
            draggable={false}
            onPointerDown={(event) => {
              if (isTogglePinnedThumbnailModeDoubleClick(event)) {
                event.preventDefault();
                togglePinnedThumbnailMode();
                return;
              }

              if (isClosePinnedImageDoubleClick(event)) {
                event.preventDefault();
                void hideCurrentPinnedImage();
                return;
              }

              if (isResetPinnedImagePointer(event)) {
                event.preventDefault();
                resetPinnedSizeAndOpacity();
                return;
              }

              if (event.button !== 0) return;
              void startPinnedWindowDrag();
            }}
          />
          {!isThumbnailMode && ['nw', 'ne', 'sw', 'se'].map(corner => (
            <div key={corner} className={`pin-corner pin-corner-${corner}`} data-pin-corner={corner}
              onPointerDown={event => {
                if (event.button !== 0) return;
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                cornerDrag.current = { x: event.screenX, y: event.screenY, zoom,
                  dx: (corner.endsWith('e') ? 1 : -1) * imageFrameSize.width / 2,
                  dy: (corner.startsWith('s') ? 1 : -1) * imageFrameSize.height / 2 };
              }}
              onPointerMove={event => {
                const start = cornerDrag.current;
                if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                const distance = (event.screenX - start.x) * start.dx + (event.screenY - start.y) * start.dy;
                const nextZoom = Math.min(2, Math.max(0.1, start.zoom * (1 + distance / (start.dx ** 2 + start.dy ** 2))));
                setZoom(nextZoom);
                void resizePinnedWindow(nextZoom, transform, false);
              }}
              onPointerUp={() => { cornerDrag.current = null; }}
              onLostPointerCapture={() => { cornerDrag.current = null; }} />
          ))}
          {pinBorder && <div aria-hidden="true" className="pointer-events-none absolute inset-0 border border-blue-500" />}
        </div>
      )}
      </div>
      {isMagnifierShown &&
        magnifierPosition &&
        magnifierImageStyle &&
        cursorColor && (
          <div
            className="pointer-events-none absolute overflow-hidden rounded-md border border-white/15 bg-[#10131a] text-hint text-white shadow-float"
            style={{
              left: `${magnifierPosition.x}px`,
              top: `${magnifierPosition.y}px`,
              width: `${PIN_MAGNIFIER_SIZE.width}px`,
              height: `${PIN_MAGNIFIER_SIZE.height}px`,
            }}
          >
            <div className="relative h-full w-full">
              <div
                className="absolute inset-0"
                style={{
                  ...magnifierImageStyle,
                  imageRendering: 'pixelated',
                }}
              />
              <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/65" />
              <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white/65" />
              <div className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm border border-white/50"
                  style={{ backgroundColor: cursorColor.hex }}
                />
                <span>{colorText}</span>
              </div>
            </div>
          </div>
        )}
      {contextMenuPosition && (
        <div
          className="absolute z-10 w-[184px] max-w-full overflow-y-auto rounded-lg bg-surface p-1 text-label text-ink shadow-e3 ring-1 ring-line"
          data-pinned-context-menu
          style={{
            left: `${contextMenuPosition.x}px`,
            top: `${contextMenuPosition.y}px`,
            maxHeight: `calc(100% - ${contextMenuPosition.y + 4}px)`,
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className="flex h-7 w-full items-center justify-between rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink"
            onClick={resetPinnedSize}
          >
            <span>{tr("重置大小")}</span>
            <span className="font-mono text-hint text-faint">
              {Math.round(zoom * 100)}%
            </span>
          </button>
          {[1, 0.75, 0.5].map((preset) => (
            <button
              key={preset}
              type="button"
              className="flex h-7 w-full items-center justify-between rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink"
              onClick={() => setPinnedOpacityPreset(preset)}
            >
              <span>{tr("透明度")}</span>
              <span className="font-mono text-hint text-faint">
                {Math.round(preset * 100)}%
              </span>
            </button>
          ))}
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            className="h-7 w-full rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink"
            onClick={movePinnedToAnotherGroup}
          >
            {tr("移到另一组")}
          </button>
          <button type="button" className="h-7 w-full rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink" onClick={togglePinBorder} title={pinBorderShortcut.toUpperCase() || undefined}>
            {pinBorder ? tr("隐藏边框") : tr("显示边框")}
          </button>
          <button
            type="button"
            className="h-7 w-full rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink"
            onClick={hideCurrentPinnedImage}
          >
            {tr("收起贴图")}
          </button>
          <button
            type="button"
            className="h-7 w-full rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink"
            onClick={hideCurrentPinnedImageGroup}
          >
            {tr("隐藏当前组")}
          </button>
          <button
            type="button"
            className="h-7 w-full rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink"
            onClick={copyCurrentPinnedImage}
          >
            {tr("复制")}
          </button>
          <button
            type="button"
            className="h-7 w-full rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink"
            onClick={savePinnedImageAs}
          >
            {tr("另存为")}
          </button>
          <button type="button" className="h-7 w-full rounded-sm px-2 text-left text-muted hover:bg-raised hover:text-ink" onClick={quickSavePinnedImageToDirectory} title={tr("保存当前尺寸 PNG 到默认目录")}>
            {tr("快速保存 PNG")}
          </button>
          <button
            type="button"
            className="h-7 w-full rounded-sm px-2 text-left text-danger hover:bg-danger-soft"
            onClick={destroyCurrentPinnedImage}
          >
            {tr("关闭当前贴图")}
          </button>
          <button
            type="button"
            className="h-7 w-full rounded-sm px-2 text-left text-danger hover:bg-danger-soft"
            onClick={destroyCurrentPinnedImageGroup}
          >
            {tr("关闭当前组")}
          </button>
          <button type="button" className="h-7 w-full rounded-sm px-2 text-left text-danger hover:bg-danger-soft" onClick={closeAllPinnedImages}>
            {tr("关闭全部贴图")}
          </button>
        </div>
      )}
      <div className="pin-dock-area" style={{ height: PINNED_DOCK_HEIGHT }} onWheel={(event) => { event.stopPropagation(); event.preventDefault(); }} onPointerDown={(event) => event.stopPropagation()}>
        <div className="pin-toolbar" role="toolbar" aria-label={tr("贴图工具栏")} style={{ visibility: isHoverToolbarForcedVisible ? 'visible' : 'hidden' }}>
          <button type="button" aria-label={tr("切换贴图边框")} aria-pressed={pinBorder} title={tr("切换边框")} onClick={togglePinBorder}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="4" width="16" height="16" rx="2.5" /></svg></button>
          <button type="button" aria-label={tr("灰度显示")} aria-pressed={visualFilter.grayscale} title={tr("灰度显示 (5)")} onClick={() => setVisualFilter((current) => nextPinnedVisualFilter(current, 'toggle-grayscale'))}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8" /><path d="M12 4v16M12 8h6.9M12 12h8M12 16h6.9" /></svg></button>
          <button type="button" aria-label={tr("反色显示")} aria-pressed={visualFilter.inverted} title={tr("反色显示 (6)")} onClick={() => setVisualFilter((current) => nextPinnedVisualFilter(current, 'toggle-invert'))}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" /></svg></button>
          <label>{tr("缩放")}<input type="range" aria-label={tr("贴图缩放")} min="10" max="200" step="1" value={Math.round(zoom * 100)} onChange={(event) => { const nextZoom = Number(event.currentTarget.value) / 100; setZoom(nextZoom); setIsThumbnailMode(false); void resizePinnedWindow(nextZoom, transform, false); }} /><output>{Math.round(zoom * 100)}%</output></label>
          <label>{tr("透明度")}<input type="range" aria-label={tr("贴图透明度")} min="5" max="100" value={Math.round(opacity * 100)} onChange={(event) => setOpacity(Number(event.currentTarget.value) / 100)} /><output>{Math.round(opacity * 100)}%</output></label>
          <button type="button" aria-label={tr("重置大小与透明度")} title={tr("重置大小与透明度")} onClick={resetPinnedSizeAndOpacity}><RetryIcon /></button>
          <button type="button" aria-label={tr("复制贴图")} title={tr("复制")} onClick={() => void copyCurrentPinnedImage()}><CopyIcon /></button>
          <button type="button" aria-label={tr("保存贴图")} title={tr("另存为")} onClick={() => void savePinnedImageAs()}><SaveIcon /></button>
          <button type="button" aria-label={tr("关闭当前贴图")} title={tr("关闭当前贴图")} onClick={() => void destroyCurrentPinnedImage()}><CloseIcon /></button>
        </div>
      </div>
    </div>
  );
}

export function readPinnedImageLaunch(search: string) {
  return readPinnedImageId(search);
}
