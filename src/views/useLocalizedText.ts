import { useSettingsConfigStore } from '../stores/settingsConfigStore';
import { translatorFor } from './localizedText';

export function useLocalizedText() {
  return useSettingsConfigStore(state => translatorFor(state.general?.language));
}

// Event handlers and formatting helpers outside React use the same saved locale.
export function currentUiText(message: string, ...values: unknown[]) {
  return translatorFor(useSettingsConfigStore.getState().general?.language)(message, ...values);
}
