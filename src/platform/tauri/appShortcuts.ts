import { invoke } from '@tauri-apps/api/core';

/** Local to the focused app window: never registers a system-wide quit shortcut. */
export function installQuitShortcut() {
  const mac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'q') return;
    if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void invoke('quit_application').catch(error => console.error('Could not quit SnapLingo:', error));
  };
  window.addEventListener('keydown', onKeyDown, true);
  return () => window.removeEventListener('keydown', onKeyDown, true);
}
