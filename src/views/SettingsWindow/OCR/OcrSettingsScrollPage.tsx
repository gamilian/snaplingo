import type { OcrSettings, ResultWindowPosition } from '../../../application/settings/ports';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { useSettingsConfigStore } from '../../../stores/settingsConfigStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SettingRow, SettingsGroup, SettingsToggle } from '../SettingsControls';
import { SettingsScrollPage } from '../SettingsScrollPage';
import { useLocalizedText } from '../../useLocalizedText';

export function OcrSettingsScrollPage() {
  const tr = useLocalizedText();
  const requestedSection = useSettingsStore((state) => state.requestedSection);
  const consumeRequestedSection = useSettingsStore((state) => state.consumeRequestedSection);
  const ocr = useSettingsConfigStore((state) => state.ocr);
  const updateOcrSettings = useSettingsConfigStore(
    (state) => state.updateOcrSettings,
  );

  if (!ocr) {
    return <div className="p-12 text-sm text-muted">{tr("设置加载中...")}</div>;
  }

  const updateOcr = (input: Partial<OcrSettings>) => {
    void updateOcrSettings(input);
  };

  return (
    <SettingsScrollPage
      title="OCR"
      description={tr("识别语言、文字处理与结果窗口设置")}
      requestedSectionId={requestedSection}
      onRequestedSectionHandled={consumeRequestedSection}
      sections={[
        {
          id: 'recognition',
          label: tr("OCR 识别与文本处理"),
          content: (
            <SettingsGroup>
              <SettingRow label={tr("识别语言")}>
                <div className="w-[230px]">
                  <CustomSelect
                    value={ocr.recognitionLanguage}
                    options={[
                      { value: 'auto', label: tr("自动检测") },
                      { value: 'zh-CN', label: tr('中文简体') },
                      { value: 'zh-TW', label: tr('中文繁体') },
                      { value: 'en', label: tr('英语') },
                      { value: 'ja', label: tr('日语') },
                      { value: 'ko', label: tr('韩语') },
                    ]}
                    onChange={(recognitionLanguage) =>
                      updateOcr({ recognitionLanguage })
                    }
                  />
                </div>
              </SettingRow>
              <ToggleRow
                label={tr("保留文本格式")}
               
                checked={ocr.preserveFormatting}
                onChange={(preserveFormatting) =>
                  updateOcr({ preserveFormatting })
                }
              />
              <ToggleRow
                label={tr("中文自动去除空格")}
                checked={ocr.removeChineseSpaces}
                onChange={(removeChineseSpaces) =>
                  updateOcr({ removeChineseSpaces })
                }
              />
              <ToggleRow
                label={tr("显示识别置信度")}
                checked={ocr.showConfidence}
                onChange={(showConfidence) => updateOcr({ showConfidence })}
              />
            </SettingsGroup>
          ),
        },
        {
          id: 'window',
          label: tr("OCR 窗口与提示"),
          content: (
            <>
              <SettingsGroup>
                <SettingRow label={tr("OCR 窗口位置")}>
                  <div className="w-[230px]">
                    <CustomSelect
                      value={ocr.windowPosition ?? 'cursor'}
                      options={[
                        { value: 'center', label: tr("居中") },
                        { value: 'below-cursor', label: tr("鼠标下方") },
                        { value: 'cursor', label: tr("鼠标位置") },
                        { value: 'last-position', label: tr("上次停留位置") },
                      ]}
                      onChange={(windowPosition) =>
                        updateOcr({
                          windowPosition: windowPosition as ResultWindowPosition,
                        })
                      }
                    />
                  </div>
                </SettingRow>
              </SettingsGroup>
              <SettingsGroup>
                <ToggleRow
                  label={tr("隐藏识别状态提示")}
                 
                  checked={ocr.hideSilentStatus ?? false}
                  onChange={(hideSilentStatus) =>
                    updateOcr({ hideSilentStatus })
                  }
                />
              </SettingsGroup>
            </>
          ),
        },
      ]}
    />
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <SettingRow label={label} description={description}>
      <SettingsToggle label={label} checked={checked} onChange={onChange} />
    </SettingRow>
  );
}
