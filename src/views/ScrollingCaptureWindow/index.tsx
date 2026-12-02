import { useEffect, useSyncExternalStore } from 'react';
import type { ScrollingCaptureRuntime } from '../../application/scrolling-capture/runtime';
import {
  CopyIcon,
  DragHandleIcon,
  ImageIcon,
  PinIcon,
  SaveIcon,
  UndoIcon,
} from '../../components/common/InterfaceIcons';
import { useLocalizedText } from '../useLocalizedText';

export function ScrollingCaptureWindow({
  runtime,
  maxHeight,
}: {
  runtime: ScrollingCaptureRuntime;
  /** Configured long-capture height limit, shown beside the current size. */
  maxHeight?: number;
}) {
  const tr = useLocalizedText();
  const { view, working, error, previewExpanded } = useSyncExternalStore(
    runtime.subscribe,
    runtime.getSnapshot,
    runtime.getSnapshot,
  );
  useEffect(() => {
    void runtime.mount();
    return () => runtime.dispose();
  }, [runtime]);
  const progress = view && maxHeight ? Math.min(1, view.height / maxHeight) : null;
  return (
    <div className="scrolling-panel" style={{ width: `${100 / (view?.ui_scale ?? 1)}vw`, height: `${100 / (view?.ui_scale ?? 1)}vh`, transform: `scale(${view?.ui_scale ?? 1})`, transformOrigin: 'top left' }}>
      <div
        className="scrolling-panel-header"
        onPointerDown={() => {
          void runtime.startDragging();
        }}
      >
        <DragHandleIcon className="scrolling-panel-grip" />
        <div className="scrolling-panel-title">
          <b>{tr("长截图")}</b>
          {view ? (
            <>
              <span className="scrolling-panel-size">{view.width.toLocaleString()} × {view.height.toLocaleString()}</span>
              {maxHeight ? <span className="scrolling-panel-limit">/ {maxHeight.toLocaleString()} px</span> : null}
            </>
          ) : (
            <span className="scrolling-panel-limit">{tr("正在准备…")}</span>
          )}
        </div>
        <span />
      </div>
      {progress !== null && (
        <div className="scrolling-panel-progress" aria-hidden="true">
          <i style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      <div className="scrolling-panel-actions">
        <button
          type="button"
          disabled={!view?.can_undo || working}
          onClick={() => {
            void runtime.undo();
          }}
          title={
            view?.shortcut_actions.includes('undo') ? 'Ctrl/Cmd+Z' : undefined
          }
        >
          <UndoIcon />{tr("撤销")}
        </button>
        <button
          type="button"
          aria-pressed={previewExpanded}
          disabled={!view || working || view.preview_available === false}
          onClick={() => {
            void runtime.togglePreview();
          }}
          title={view?.preview_available === false ? tr("当前屏幕没有足够的预览空间") : previewExpanded ? tr("隐藏鼠标穿透预览") : tr("显示鼠标穿透预览")}
        >
          <ImageIcon />{tr("预览")}
        </button>
        <span className="scrolling-panel-separator" aria-hidden="true" />
        <button
          type="button"
          className="is-icon"
          disabled={!view || working}
          onClick={() => {
            void runtime.finish({ type: 'copy' });
          }}
          title={tr("复制")}
          aria-label={tr("复制")}
        >
          <CopyIcon />
        </button>
        <button
          type="button"
          className="is-icon"
          disabled={!view || working}
          onClick={() => {
            void runtime.save();
          }}
          title={tr("另存为 PNG、JPEG 或 WebP")}
          aria-label={tr("另存为")}
        >
          <SaveIcon />
        </button>
        <button
          type="button"
          className="is-icon"
          disabled={!view || working}
          onClick={() => {
            void runtime.finish({ type: 'pin' });
          }}
          title={tr("贴图")}
          aria-label={tr("贴图")}
        >
          <PinIcon />
        </button>
        <span className="flex-1" />
        <button
          type="button"
          className="is-ghost"
          disabled={working}
          onClick={() => {
            void runtime.cancel();
          }}
          title={view?.shortcut_actions.includes('cancel') ? 'Esc' : undefined}
        >
          {tr("取消")}
        </button>
        <button type="button" className="is-primary" disabled={!view || working} onClick={() => void runtime.finish({ type: 'complete' })} title={view?.shortcut_actions.includes('complete') ? tr("Enter · 复制并保存 PNG 到默认目录") : tr("复制并保存 PNG 到默认目录")}>
          {tr("完成")}
          {view?.shortcut_actions.includes('complete') && <kbd aria-hidden="true">↵</kbd>}
        </button>
      </div>
      <p
        className={`scrolling-panel-hint ${error ? 'is-error' : ''}`}
        role={error ? 'alert' : 'status'}
      >
        {working
          ? tr("正在处理…")
          : (error ?? view?.hint ?? tr("滚动扩展长图，往回滚可收回多截的部分。完成后复制并保存 PNG。"))}
        {error && (
          <button
            type="button"
            className="ml-2 underline"
            onClick={runtime.resume}
          >
            {tr("重试")}
          </button>
        )}
      </p>
    </div>
  );
}

export function ScrollingCapturePreviewWindow({ runtime }: { runtime: Pick<ScrollingCaptureRuntime, 'subscribe' | 'getSnapshot' | 'mount' | 'dispose'> }) {
  const tr = useLocalizedText();
  const { view } = useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot);
  useEffect(() => { void runtime.mount(); return () => runtime.dispose(); }, [runtime]);
  return <div className="pointer-events-none flex h-screen w-screen items-end justify-center overflow-hidden">
    {view && <img className="max-h-full max-w-full object-contain" src={`data:image/png;base64,${view.preview_base64}`} alt={tr("长截图实时预览")} draggable={false} />}
  </div>;
}

export function ScrollingCaptureOutlineWindow({ scale = 1, desktopScale }: { scale?: number; desktopScale?: number }) {
  const tr = useLocalizedText();
  const borderWidth = 2 * scale * (desktopScale ? desktopScale / window.devicePixelRatio : 1);
  return <div aria-label={tr("长截图选区边框")} className="pointer-events-none h-screen w-screen border-blue-500" style={{ borderStyle: 'solid', borderWidth }} />;
}
