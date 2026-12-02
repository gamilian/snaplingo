import { useEffect, useState } from 'react';
import { ChevronRightIcon, OcrIcon, ShieldIcon, TranslationIcon } from '../../components/common/InterfaceIcons';
import { ProviderBrandIcon } from '../../components/common/ProviderBrandIcon';
import { useProviderStore } from '../../stores/providerStore';
import { useSettingsConfigStore } from '../../stores/settingsConfigStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useHotkeyConfigStore } from '../../stores/hotkeyConfigStore';
import { useRequiredPermissions } from '../PermissionControls';
import { FeatureHotkeysSection } from './Hotkey/FeatureHotkeysSection';
import { SCREENSHOT_HOTKEYS, TRANSLATION_HOTKEYS, OCR_HOTKEYS } from './Hotkey/actions';
import { AnnotationShortcutSettings } from './Screenshot/AnnotationShortcutSettings';
import { PinBorderShortcutSettings } from './Screenshot/PinBorderShortcutSettings';
import { ProviderPrivacyTag } from './Services/ProviderCard';
import { SettingsGroup } from './SettingsControls';
import { SettingsScrollPage } from './SettingsScrollPage';
import { useSettingsRuntime } from './runtimeContext';
import { useLocalizedText } from '../useLocalizedText';

export function OverviewPage() {
  const tr = useLocalizedText();
  const runtime = useSettingsRuntime();
  const permissions = useRequiredPermissions(runtime.permissions);
  const providers = useProviderStore((state) => state.translationProviders);
  const activeIds = useProviderStore((state) => state.activeTranslationProviders);
  const ocrProviders = useProviderStore((state) => state.ocrProviders);
  const activeOcr = useProviderStore((state) => state.activeOcrProvider);
  const screenshot = useSettingsConfigStore((state) => state.screenshot);
  const updateScreenshot = useSettingsConfigStore((state) => state.updateScreenshotSettings);
  const snapshot = useHotkeyConfigStore((state) => state.snapshot);
  const resetCategory = useHotkeyConfigStore((state) => state.resetCategory);
  const requestedSection = useSettingsStore((state) => state.requestedSection);
  const consumeRequestedSection = useSettingsStore((state) => state.consumeRequestedSection);
  const navigate = useSettingsStore((state) => state.navigate);
  const [error, setError] = useState<string | null>(null);
  const loadTranslation = useProviderStore((state) => state.loadTranslationProviders);
  const loadOcr = useProviderStore((state) => state.loadOcrProviders);
  useEffect(() => {
    let disposed = false;
    void Promise.all([loadTranslation(), loadOcr()]).catch((cause) => { if (!disposed) setError(String(cause)); });
    return () => { disposed = true; };
  }, [loadTranslation, loadOcr]);
  const ocr = ocrProviders.find((provider) => provider.id === activeOcr);
  const activeProviders = activeIds.flatMap((id) => providers.filter((provider) => provider.id === id));
  const ready = permissions.error === null && permissions.status?.screenRecording;

  const resetAll = async () => {
    if (!confirm(tr("恢复全部全局快捷键、贴图边框快捷键与编辑器单键到默认值？"))) return;
    try {
      for (const category of ['screenshot', 'translation', 'ocr'] as const) await resetCategory(category);
      await updateScreenshot({ annotationToolShortcuts: {}, pinBorderShortcut: 'b' });
      setError(null);
    } catch (cause) { setError(String(cause)); }
  };
  const detectConflicts = () => {
    if (!snapshot) return;
    const configured = Object.values(snapshot).flatMap((category) => Object.values(category)).filter((key) => key && key !== '未设置');
    const duplicates = configured.filter((key, index) => configured.indexOf(key) !== index);
    alert(duplicates.length ? tr("发现冲突：{0}", [...new Set(duplicates)].join('、')) : tr("未发现全局快捷键冲突"));
  };

  return (
    <SettingsScrollPage
      title={tr("概览与快捷键")}
      description={tr("系统状态与全部快捷键管理，点击按键即可重新录制")}
      requestedSectionId={requestedSection}
      onRequestedSectionHandled={consumeRequestedSection}
      actions={<><button type="button" className="settings-action" onClick={detectConflicts}>{tr("检测冲突")}</button><button type="button" className="settings-action" onClick={() => void resetAll()}>{tr("全部恢复默认")}</button></>}
      intro={<>
        {error && <p role="alert" className="mb-4 text-xs text-danger">{error}</p>}
        <div className="settings-card settings-status">
          <button type="button" className="settings-status-item" onClick={() => navigate({ tab: 'general', section: 'permissions' })}>
            <span className={`settings-status-icon${ready ? ' is-good' : ''}`}><ShieldIcon /></span>
            <span className="settings-status-text"><small>{tr("系统权限")}</small><b>{permissions.error ? tr("检测失败") : !permissions.status ? tr("检测中") : ready ? tr("已就绪") : tr("待授权")}</b></span>
            <ChevronRightIcon className="settings-status-chevron" />
          </button>
          <button type="button" className="settings-status-item" onClick={() => navigate({ tab: 'services', section: 'ocr' })}>
            <span className="settings-status-icon"><OcrIcon /></span>
            <span className="settings-status-text"><small>{tr("OCR 引擎")}</small><b><span className="truncate">{ocr ? ocr.isBuiltin ? tr(ocr.name) : ocr.name : tr("尚未启用")}</span>{ocr && <ProviderPrivacyTag isLocal={ocr.isLocal} />}</b></span>
            <ChevronRightIcon className="settings-status-chevron" />
          </button>
          <button type="button" className="settings-status-item" onClick={() => navigate({ tab: 'services', section: 'translation' })}>
            <span className="settings-status-icon"><TranslationIcon /></span>
            <span className="settings-status-text"><small>{tr("翻译服务")}</small><b>{activeProviders.length ? tr("{0} 个已启用", activeProviders.length) : tr("尚未启用")}<span className="settings-status-logos">{activeProviders.slice(0, 4).map((provider) => <ProviderBrandIcon key={provider.id} {...provider} small />)}</span></b></span>
            <ChevronRightIcon className="settings-status-chevron" />
          </button>
        </div>
      </>}
      sections={[
        { id: 'screenshot', label: tr("截图快捷键"), content: <><FeatureHotkeysSection category="screenshot" actions={SCREENSHOT_HOTKEYS} /><SettingsGroup><PinBorderShortcutSettings value={screenshot?.pinBorderShortcut} onUpdate={(pinBorderShortcut) => updateScreenshot({ pinBorderShortcut })} /></SettingsGroup></> },
        { id: 'translation', label: tr("翻译快捷键"), content: <FeatureHotkeysSection category="translation" actions={TRANSLATION_HOTKEYS} /> },
        { id: 'ocr', label: tr("OCR 快捷键"), content: <FeatureHotkeysSection category="ocr" actions={OCR_HOTKEYS} /> },
        { id: 'editor', label: tr("截图编辑器单键"), description: tr("仅在截图编辑器激活时生效"), content: <AnnotationShortcutSettings value={screenshot?.annotationToolShortcuts} onUpdate={(annotationToolShortcuts) => updateScreenshot({ annotationToolShortcuts })} /> },
      ]}
    />
  );
}
