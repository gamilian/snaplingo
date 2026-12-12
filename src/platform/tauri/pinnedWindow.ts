import { invoke } from '@tauri-apps/api/core';
import {
  getCurrentWindow,
  PhysicalPosition,
} from '@tauri-apps/api/window';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type { PinnedWindowPort } from '../../application/pinned-image/ports';
let resizeTail = Promise.resolve();
let resizeRevision = 0;
let currentBottomInset = 0;
let positionRemainder: [number, number] = [0, 0];

export const pinnedWindow: PinnedWindowPort = {
  resize(width, height, bottomInset = 0) {
    const revision = ++resizeRevision;
    const operation = resizeTail.then(async () => {
      // Keep the latest pending gesture sample while a native resize is in flight.
      if (revision !== resizeRevision) return;
      positionRemainder = await invoke<[number, number]>('resize_pinned_window', {
        width, height, bottomInset, previousBottomInset: currentBottomInset, positionRemainder,
      });
      currentBottomInset = bottomInset;
    });
    resizeTail = operation.catch(() => {});
    return operation;
  },
  async moveBy(deltaX, deltaY) {
    const window = getCurrentWindow();
    const position = await window.outerPosition();
    const scale = await window.scaleFactor();

    await window.setPosition(
      new PhysicalPosition(position.x + Math.round(deltaX * scale), position.y + Math.round(deltaY * scale)),
    );
  },
  startDragging() {
    return getCurrentWindow().startDragging();
  },
  setShadow(enabled) {
    return getCurrentWindow().setShadow(enabled);
  },
  close() {
    return getCurrentWebviewWindow().close();
  },
};
