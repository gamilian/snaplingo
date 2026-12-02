import { currentUiText } from '../../useLocalizedText';
import type { HotkeyCategory } from '../../../application/settings/ports';

interface SaveHotkeyWithRegistrationInput {
  category: HotkeyCategory;
  action: string;
  hotkey: string;
  updateHotkey: (
    category: HotkeyCategory,
    action: string,
    hotkey: string,
  ) => Promise<unknown>;
  reportError: (message: string) => void;
}

export async function saveHotkeyWithRegistration({
  category,
  action,
  hotkey,
  updateHotkey,
  reportError,
}: SaveHotkeyWithRegistrationInput) {
  try {
    await updateHotkey(category, action, hotkey);
    return true;
  } catch (err) {
    reportError(currentUiText('快捷键 {0} 注册失败：{1}', hotkey, errorMessage(err)));
    return false;
  }
}

function errorMessage(err: unknown) {
  if (err instanceof Error) return err.message;
  return String(err);
}
