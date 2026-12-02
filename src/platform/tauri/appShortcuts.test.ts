// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installQuitShortcut } from './appShortcuts';

const invoke = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
let dispose = () => {};
afterEach(() => { dispose(); vi.restoreAllMocks(); invoke.mockClear(); });

it.each(['MacIntel', 'Win32', 'Linux x86_64'])('quits only on the local platform shortcut (%s)', platform => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
  dispose = installQuitShortcut();
  const mac = platform === 'MacIntel';
  const event = new KeyboardEvent('keydown', { key: 'q', metaKey: mac, ctrlKey: !mac, cancelable: true });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(invoke).toHaveBeenCalledExactlyOnceWith('quit_application');
});

describe('unrelated key presses', () => {
  it.each([
    { key: 'q' },
    { key: 'q', ctrlKey: true },
    { key: 'q', metaKey: true, shiftKey: true },
    { key: 'q', metaKey: true, altKey: true },
    { key: 'q', metaKey: true, repeat: true },
    { key: 'w', metaKey: true },
  ])('does not quit for %j', input => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    dispose = installQuitShortcut();
    const event = new KeyboardEvent('keydown', { ...input, cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });
});

it('removes the handler on disposal', () => {
  dispose = installQuitShortcut();
  dispose();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', metaKey: true, ctrlKey: true }));
  expect(invoke).not.toHaveBeenCalled();
});
