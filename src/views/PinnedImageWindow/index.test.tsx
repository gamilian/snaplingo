// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { PinnedImageRuntime } from '../../application/pinned-image/runtime';
import { useSettingsConfigStore } from '../../stores/settingsConfigStore';
import { PinnedImageWindow } from './index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const runtime = {
  load: vi.fn(async () => ({
    id: 'pin-1',
    image_base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==',
    width: 400,
    height: 300,
  })),
  resize: vi.fn(async () => undefined),
  setShadow: vi.fn(async () => undefined),
} as unknown as PinnedImageRuntime;

let root: Root;
let container: HTMLDivElement;
let frameCallbacks: Map<number, FrameRequestCallback>;

async function flushZoomFrame() {
  await act(async () => {
    const callbacks = [...frameCallbacks.values()];
    frameCallbacks.clear();
    callbacks.forEach(callback => callback(16));
  });
}

async function pressKey(key: string, modifiers: KeyboardEventInit = {}) {
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, ...modifiers }));
  });
}

describe('pinned image input', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    frameCallbacks = new Map();
    let frameId = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frameCallbacks.set(++frameId, callback); return frameId; });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frameCallbacks.delete(id));
    useSettingsConfigStore.setState({ screenshot: null });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<PinnedImageWindow runtime={runtime} />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it('combines high-frequency wheel samples into one paint and native resize per frame', async () => {
    vi.mocked(runtime.resize).mockClear();
    const image = container.querySelector('img')!;
    for (let sample = 0; sample < 4; sample++) {
      await act(async () => { image.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: -20 })); });
    }
    expect(runtime.resize).not.toHaveBeenCalled();
    await flushZoomFrame();
    expect(runtime.resize).toHaveBeenCalledTimes(1);
    expect(runtime.resize).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 1.083 }));
  });

  it('zooms smoothly with wheel input without changing opacity, even with modifiers', async () => {
    await pressKey('-', { ctrlKey: true });
    const image = container.querySelector('img')!;
    const zoom = container.querySelector<HTMLInputElement>('[aria-label="贴图缩放"]')!;
    const initialOpacity = image.style.opacity;
    const getWidth = () => Number.parseFloat(container.querySelector<HTMLElement>('.pin-image-area > div')!.style.width);
    const initialWidth = getWidth();
    expect(zoom.max).toBe('200');
    expect(zoom.step).toBe('1');

    for (const modifiers of [{}, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      await act(async () => {
        image.dispatchEvent(new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: -20,
          ...modifiers,
        }));
      });
      await flushZoomFrame();
      const width = getWidth();
      expect(width).toBeGreaterThan(initialWidth);
      expect(image.style.opacity).toBe(initialOpacity);
      expect(runtime.resize).toHaveBeenCalled();
    }
    const dock = container.querySelector('.pin-dock-area')!;
    const dockWheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -120 });
    await act(async () => { dock.dispatchEvent(dockWheel); });
    expect(dockWheel.defaultPrevented).toBe(true);
    expect(zoom.value).toBe('108');
  });

  it('caps corner-drag zoom at 200 percent', async () => {
    const corner = container.querySelector<HTMLElement>('[data-pin-corner="se"]')!;
    corner.setPointerCapture = vi.fn();
    corner.hasPointerCapture = vi.fn(() => true);
    const down = new MouseEvent('pointerdown', { bubbles: true, button: 0, screenX: 100, screenY: 100 });
    Object.defineProperty(down, 'pointerId', { value: 1 });
    const move = new MouseEvent('pointermove', { bubbles: true, button: 0, screenX: 2100, screenY: 2100 });
    Object.defineProperty(move, 'pointerId', { value: 1 });
    await act(async () => { corner.dispatchEvent(down); corner.dispatchEvent(move); });
    await flushZoomFrame();
    expect(container.querySelector<HTMLInputElement>('[aria-label="贴图缩放"]')?.value).toBe('200');
    expect(runtime.resize).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 2 }));
  });

  it('limits toolbar zoom to 200 percent and retains keyboard zoom, opacity, and reset', async () => {
    const image = container.querySelector('img')!;
    const zoom = container.querySelector<HTMLInputElement>('[aria-label="贴图缩放"]')!;
    expect(zoom.max).toBe('200');
    await pressKey('+');
    await flushZoomFrame();
    expect(zoom.value).toBe('110');
    expect(runtime.resize).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 1.1 }));
    await pressKey('-', { metaKey: true });
    expect(Number(image.style.opacity)).toBeLessThan(1);
    await pressKey('0');
    expect(zoom.value).toBe('100');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(zoom, '200');
      zoom.dispatchEvent(new Event('input', { bubbles: true }));
      zoom.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flushZoomFrame();
    expect(zoom.value).toBe('200');
    expect(runtime.resize).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 2 }));
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[aria-label="重置大小与透明度"]')!.click();
    });
    expect(image.style.opacity).toBe('1');
    expect(zoom.value).toBe('100');
  });
});
