import { useState } from 'react';
import { PlusIcon } from '../../../components/common/InterfaceIcons';
import { useProviderStore } from '../../../stores/providerStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SettingsScrollPage } from '../SettingsScrollPage';
import { OcrProvidersPage } from './OcrProvidersPage';
import { TranslationProvidersPage } from './TranslationProvidersPage';
import { TtsProvidersPage } from './TtsProvidersPage';
import { useLocalizedText } from '../../useLocalizedText';

export function ServicesPage() {
  const tr = useLocalizedText();
  const [addRequest, setAddRequest] = useState(0);
  const navigate = useSettingsStore((state) => state.navigate);
  const requestedSection = useSettingsStore((state) => state.requestedSection);
  const consumeRequestedSection = useSettingsStore((state) => state.consumeRequestedSection);
  const activeCount = useProviderStore((state) => state.activeTranslationProviders.length);
  return <SettingsScrollPage compact title={tr("服务")} description={tr("翻译、OCR 与语音朗读服务的启用、顺序和配置")}
    actions={<button type="button" className="settings-action settings-action-primary" onClick={() => { setAddRequest((request) => request + 1); navigate({ tab: 'services', section: 'translation' }); }}><PlusIcon />{tr("添加 AI 翻译服务")}</button>}
    requestedSectionId={requestedSection} onRequestedSectionHandled={consumeRequestedSection}
    sections={[
      { id: 'translation', label: tr("翻译服务"), description: tr("已启用 {0} 个 · 拖动手柄调整显示顺序", activeCount), content: <TranslationProvidersPage addRequest={addRequest} showAddAction={false} /> },
      { id: 'ocr', label: tr("OCR 识别引擎"), description: tr("单选 · 同一时间只使用一个"), content: <OcrProvidersPage /> },
      { id: 'tts', label: tr("语音朗读"), description: tr("系统语音合成（TTS）"), content: <TtsProvidersPage /> },
    ]} />;
}
