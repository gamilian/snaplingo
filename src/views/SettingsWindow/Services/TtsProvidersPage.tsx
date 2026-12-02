import { useEffect, useState } from 'react';
import { PlayIcon } from '../../../components/common/InterfaceIcons';
import { CustomRange } from '../../../components/common/CustomRange';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { useSettingsConfigStore } from '../../../stores/settingsConfigStore';
import { SettingRow, SettingsGroup } from '../SettingsControls';
import { useSettingsRuntime } from '../runtimeContext';
import { useLocalizedText } from '../../useLocalizedText';

export function TtsProvidersPage() {
  const tr = useLocalizedText();
  const runtime = useSettingsRuntime();
  const general = useSettingsConfigStore((state) => state.general);
  const updateGeneralSettings = useSettingsConfigStore(
    (state) => state.updateGeneralSettings,
  );
  const [voices, setVoices] = useState<
    Array<{ id: string; name: string; locale: string }>
  >([]);
  const [testStatus, setTestStatus] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    runtime.tts.listVoices().then(
      (items) => {
        if (!disposed) setVoices(items);
      },
      () => {
        if (!disposed) setVoices([]);
      },
    );
    return () => {
      disposed = true;
    };
  }, [runtime]);

  if (!general) {
    return <div className="p-12 text-sm text-muted">{tr("设置加载中...")}</div>;
  }

  const voice = general.systemTtsVoice ?? '';
  const rate = general.systemTtsRate ?? 180;
  const updateTts = (input: { systemTtsVoice?: string; systemTtsRate?: number }) => {
    void updateGeneralSettings(input);
  };

  const preview = () => {
    setTestStatus(tr("正在朗读"));
    void runtime.tts.speak(tr("SnapLingo 系统语音测试"), general.language === 'en' ? 'en-US' : 'zh-CN').then(
      () => setTestStatus(tr("已开始朗读")),
      (error) =>
        setTestStatus(error instanceof Error ? error.message : String(error)),
    );
  };

  return (
    <SettingsGroup>
      <SettingRow label={tr("语音")} description={testStatus ?? undefined}>
        <div className="flex items-center gap-1.5">
          <div className="w-[220px]">
            <CustomSelect
              value={voice}
              options={[
                { value: '', label: tr("系统默认") },
                ...voices.map((item) => ({
                  value: item.id,
                  label: `${item.name} · ${item.locale}`,
                })),
              ]}
              onChange={(systemTtsVoice) => updateTts({ systemTtsVoice })}
            />
          </div>
          <button type="button" className="settings-action" onClick={preview}>
            <PlayIcon />{tr("试听")}
          </button>
        </div>
      </SettingRow>
      <SettingRow label={tr("语速")} description={tr("每分钟朗读字数")}>
        <div className="flex w-[260px] items-center gap-3">
          <CustomRange
            value={rate}
            min={80}
            max={400}
            step={10}
            onChange={(systemTtsRate) => updateTts({ systemTtsRate })}
          />
          <span className="w-12 text-right text-xs font-medium tabular-nums text-ink">
            {rate}
          </span>
        </div>
      </SettingRow>
    </SettingsGroup>
  );
}
