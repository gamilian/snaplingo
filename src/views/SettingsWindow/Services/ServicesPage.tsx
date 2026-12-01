import { useState } from 'react';
import { PlusIcon } from '../../../components/common/InterfaceIcons';
import { useProviderStore } from '../../../stores/providerStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SettingsScrollPage } from '../SettingsScrollPage';
import { OcrProvidersPage } from './OcrProvidersPage';
import { TranslationProvidersPage } from './TranslationProvidersPage';
import { TtsProvidersPage } from './TtsProvidersPage';

export function ServicesPage() {
  const [addRequest, setAddRequest] = useState(0);
  const navigate = useSettingsStore((state) => state.navigate);
  const requestedSection = useSettingsStore((state) => state.requestedSection);
  const consumeRequestedSection = useSettingsStore((state) => state.consumeRequestedSection);
  const activeCount = useProviderStore((state) => state.activeTranslationProviders.length);
  return <SettingsScrollPage compact title="服务" description="翻译、OCR 与语音朗读服务的启用、顺序和配置"
    actions={<button type="button" className="settings-action settings-action-primary" onClick={() => { setAddRequest((request) => request + 1); navigate({ tab: 'services', section: 'translation' }); }}><PlusIcon />添加 AI 翻译服务</button>}
    requestedSectionId={requestedSection} onRequestedSectionHandled={consumeRequestedSection}
    sections={[
      { id: 'translation', label: '翻译服务', description: `已启用 ${activeCount} 个 · 拖动手柄调整显示顺序`, content: <TranslationProvidersPage addRequest={addRequest} showAddAction={false} /> },
      { id: 'ocr', label: 'OCR 识别引擎', description: '单选 · 同一时间只使用一个', content: <OcrProvidersPage /> },
      { id: 'tts', label: '语音朗读', description: '系统语音合成（TTS）', content: <TtsProvidersPage /> },
    ]} />;
}
