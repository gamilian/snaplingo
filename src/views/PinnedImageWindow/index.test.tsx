// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import type { PinnedImageRuntime } from '../../application/pinned-image/runtime';
import { useSettingsConfigStore } from '../../stores/settingsConfigStore';
import { PinnedImageWindow } from './index';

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

async function pressKey(key: string, modifiers: KeyboardEventInit = {}) {
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, ...modifiers }));
  });
}

describe('pinned image input', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    useSettingsConfigStore.setState({ screenshot: null });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<PinnedImageWindow runtime={runtime} />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it('does not change zoom or opacity when scrolling over the image or toolbar', async () => {
    await pressKey('+');
    await pressKey('-', { ctrlKey: true });
    const image = container.querySelector('img')!;
    const zoom = container.querySelector<HTMLInputElement>('[aria-label="贴图缩放"]')!;
    const initialOpacity = image.style.opacity;
    expect(zoom.value).toBe('110');
    expect(Number(initialOpacity)).toBeLessThan(1);
    vi.mocked(runtime.resize).mockClear();

    for (const target of [image, container.querySelector('.pin-dock-area')!]) {
      for (const modifiers of [{}, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
        for (const deltaY of [-120, 120]) {
          await act(async () => {
            target.dispatchEvent(new WheelEvent('wheel', {
              bubbles: true,
              cancelable: true,
              deltaY,
              ...modifiers,
            }));
          });
          expect(zoom.value).toBe('110');
          expect(image.style.opacity).toBe(initialOpacity);
          expect(runtime.resize).not.toHaveBeenCalled();
        }
      }
    }
  });

  it('retains keyboard zoom, keyboard opacity, and the reset control', async () => {
    const image = container.querySelector('img')!;
    const zoom = container.querySelector<HTMLInputElement>('[aria-label="贴图缩放"]')!;
    await pressKey('+');
    expect(zoom.value).toBe('110');
    expect(runtime.resize).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 1.1 }));
    await pressKey('-', { metaKey: true });
    expect(Number(image.style.opacity)).toBeLessThan(1);
    await pressKey('0');
    expect(zoom.value).toBe('100');
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[aria-label="重置大小与透明度"]')!.click();
    });
    expect(image.style.opacity).toBe('1');
    expect(zoom.value).toBe('100');
  });
});
