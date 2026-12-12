import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke, close, outerPosition, scaleFactor, setPosition, startDragging } = vi.hoisted(() => ({
  invoke: vi.fn(), close: vi.fn(), outerPosition: vi.fn(), scaleFactor: vi.fn(), setPosition: vi.fn(), startDragging: vi.fn(),
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ outerPosition, scaleFactor, setPosition, startDragging }),
  PhysicalPosition: class { constructor(public x: number, public y: number) {} },
}));
vi.mock('@tauri-apps/api/webviewWindow', () => ({ getCurrentWebviewWindow: () => ({ close }) }));

import { pinnedWindow } from './pinnedWindow';

describe('Tauri pinned window adapter', () => {
  beforeEach(async () => {
    invoke.mockReset().mockResolvedValue([0, 0]);
    await pinnedWindow.resize(300, 200);
    invoke.mockClear();
    close.mockReset().mockResolvedValue(undefined);
    outerPosition.mockReset().mockResolvedValue({ x: 100, y: 200 });
    scaleFactor.mockReset().mockResolvedValue(1);
    setPosition.mockReset().mockResolvedValue(undefined);
    startDragging.mockReset().mockResolvedValue(undefined);
  });

  it('updates size and position in a single native operation, preserving dock geometry', async () => {
    await pinnedWindow.resize(360, 302, 102);
    expect(invoke).toHaveBeenLastCalledWith('resize_pinned_window', {
      width: 360, height: 302, bottomInset: 102, previousBottomInset: 0, positionRemainder: [0, 0],
    });
    await pinnedWindow.resize(600, 502, 102);
    expect(invoke).toHaveBeenLastCalledWith('resize_pinned_window', {
      width: 600, height: 502, bottomInset: 102, previousBottomInset: 102, positionRemainder: [0, 0],
    });
    expect(outerPosition).not.toHaveBeenCalled();
    expect(setPosition).not.toHaveBeenCalled();
  });

  it('coalesces pending zoom samples and applies the latest after an in-flight resize', async () => {
    let finish!: (remainder: [number, number]) => void;
    invoke.mockImplementationOnce(() => new Promise<[number, number]>(resolve => { finish = resolve; }));
    const first = pinnedWindow.resize(360, 302, 102);
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledOnce());
    const intermediate = pinnedWindow.resize(480, 372, 102);
    const last = pinnedWindow.resize(640, 462, 102);
    finish([0.5, -0.5]);
    await Promise.all([first, intermediate, last]);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke).toHaveBeenLastCalledWith('resize_pinned_window', {
      width: 640, height: 462, bottomInset: 102, previousBottomInset: 102, positionRemainder: [0.5, -0.5],
    });
  });

  it('recovers after failure without committing the failed dock geometry', async () => {
    invoke.mockRejectedValueOnce(new Error('window busy'));
    await expect(pinnedWindow.resize(360, 302, 102)).rejects.toThrow('window busy');
    await pinnedWindow.resize(400, 300);
    expect(invoke).toHaveBeenLastCalledWith('resize_pinned_window', {
      width: 400, height: 300, bottomInset: 0, previousBottomInset: 0, positionRemainder: [0, 0],
    });
  });

  it('keeps up with 60 Hz zoom input over an 8 ms native bridge', async () => {
    vi.useFakeTimers();
    invoke.mockImplementation(() => new Promise<[number, number]>(resolve => setTimeout(() => resolve([0, 0]), 8)));
    let completed = 0;
    try {
      for (let sample = 0; sample < 60; sample++) {
        void pinnedWindow.resize(360 + sample, 302 + sample, 102).then(() => { completed++; });
        await vi.advanceTimersByTimeAsync(1000 / 60);
      }
      expect(invoke.mock.calls.length, 'native updates for 60 zoom samples').toBeGreaterThanOrEqual(55);
      expect(completed).toBe(60);
    } finally {
      await vi.runAllTimersAsync();
      vi.useRealTimers();
    }
  });

  it('moves by logical pixels on a high-DPI display', async () => {
    scaleFactor.mockResolvedValue(2);
    await pinnedWindow.moveBy(12, -24);
    expect(setPosition).toHaveBeenCalledWith({ x: 124, y: 152 });
  });

  it('retains native dragging and closing', async () => {
    await pinnedWindow.startDragging();
    await pinnedWindow.close();
    expect(startDragging).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });
});
