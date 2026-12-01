import type { ReactNode } from 'react';
import { useSettingsStore } from '../../../stores/settingsStore';
import type {
  ResultWindowPosition,
  SelectionTextMode,
  TranslationInputState,
  TranslationSettings,
} from '../../../application/settings/ports';
import { TRANSLATION_LANGUAGES } from '../../../application/translation/languages';
import { ForwardIcon } from '../../../components/common/InterfaceIcons';
import { CustomRange } from '../../../components/common/CustomRange';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { useSettingsConfigStore } from '../../../stores/settingsConfigStore';
import { SettingRow, SettingsGroup, SettingsSegmented, SettingsToggle, SettingsToggleGrid } from '../SettingsControls';
import { SettingsScrollPage } from '../SettingsScrollPage';

const POSITION_OPTIONS = [
  { value: 'center', label: '居中' },
  { value: 'below-cursor', label: '鼠标下方' },
  { value: 'cursor', label: '鼠标位置' },
  { value: 'last-position', label: '上次停留位置' },
];

const INPUT_STATE_OPTIONS = [
  { value: 'last', label: '上次状态' },
  { value: 'collapsed', label: '折叠' },
  { value: 'expanded', label: '展开' },
];

export function TranslationSettingsScrollPage() {
  const requestedSection = useSettingsStore((state) => state.requestedSection);
  const consumeRequestedSection = useSettingsStore((state) => state.consumeRequestedSection);
  const translation = useSettingsConfigStore((state) => state.translation);
  const updateTranslationSettings = useSettingsConfigStore(
    (state) => state.updateTranslationSettings,
  );

  if (!translation) {
    return <div className="p-12 text-sm text-muted">设置加载中...</div>;
  }

  const updateTranslation = (input: Partial<TranslationSettings>) => {
    void updateTranslationSettings(input);
  };

  const languageOptions = TRANSLATION_LANGUAGES.map((language) => ({
    value: language.code,
    label: language.chineseName,
  }));

  return (
    <SettingsScrollPage
      title="翻译"
      requestedSectionId={requestedSection}
      onRequestedSectionHandled={consumeRequestedSection}
      description="默认语言、取词方式与结果窗口行为"
      sections={[
        {
          id: 'language',
          label: '语言与取词',
          content: (
            <SettingsGroup>
              <SettingRow label="默认语言" description="结果窗口打开时使用的语言对">
                <div className="flex items-center gap-1.5">
                  <SelectField
                    className="w-[136px]"
                    value={translation.defaultSourceLang}
                    options={languageOptions}
                    onChange={(defaultSourceLang) =>
                      updateTranslation({ defaultSourceLang })
                    }
                  />
                  <ForwardIcon className="h-3.5 w-3.5 shrink-0 text-faint" aria-label="翻译为" />
                  <SelectField
                    className="w-[136px]"
                    value={translation.defaultTargetLang}
                    options={[
                      { value: 'auto', label: '自动' },
                      ...languageOptions.filter((option) => option.value !== 'auto'),
                    ]}
                    onChange={(defaultTargetLang) =>
                      updateTranslation({ defaultTargetLang })
                    }
                  />
                </div>
              </SettingRow>
              <SettingRow label="取词模式" description="划词翻译获取选中文本的方式">
                <SettingsSegmented
                  label="取词模式"
                  value={translation.selectionTextMode ?? 'smart'}
                  options={[
                    { value: 'smart', label: '智能' },
                    { value: 'quality', label: '效果优先' },
                    { value: 'speed', label: '速度优先' },
                  ]}
                  onChange={(selectionTextMode) =>
                    updateTranslation({
                      selectionTextMode: selectionTextMode as SelectionTextMode,
                    })
                  }
                />
              </SettingRow>
            </SettingsGroup>
          ),
        },
        {
          id: 'window',
          label: '结果窗口',
          content: (
            <>
              <SettingsGroup title="弹出位置">
                <SettingRow label="划词翻译与截图翻译">
                  <PositionSelect
                    value={translation.selectionWindowPosition ?? 'cursor'}
                    onChange={(selectionWindowPosition) =>
                      updateTranslation({ selectionWindowPosition })
                    }
                  />
                </SettingRow>
                <SettingRow label="手动翻译窗口">
                  <PositionSelect
                    value={translation.inputWindowPosition ?? 'center'}
                    onChange={(inputWindowPosition) =>
                      updateTranslation({ inputWindowPosition })
                    }
                  />
                </SettingRow>
              </SettingsGroup>
              <SettingsGroup title="尺寸">
                <SettingRow label="窗口宽度" description="300 – 1000 pt">
                  <RangeValue value={`${translation.windowWidth ?? 660} pt`}>
                    <CustomRange
                      value={translation.windowWidth ?? 660}
                      min={300}
                      max={1000}
                      step={10}
                      onChange={(windowWidth) => updateTranslation({ windowWidth })}
                    />
                  </RangeValue>
                </SettingRow>
                <SettingRow label="最高屏幕占比" description="内容超出时在窗口内滚动">
                  <RangeValue value={`${translation.maxWindowHeightRatio ?? 70}%`}>
                    <CustomRange
                      value={translation.maxWindowHeightRatio ?? 70}
                      min={30}
                      max={90}
                      step={1}
                      onChange={(maxWindowHeightRatio) =>
                        updateTranslation({ maxWindowHeightRatio })
                      }
                    />
                  </RangeValue>
                </SettingRow>
              </SettingsGroup>
              <SettingsGroup title="原文输入框默认状态">
                <SettingRow label="划词翻译时">
                  <InputStateSegmented
                    label="划词翻译时原文输入框状态"
                    value={translation.selectionInputState ?? 'last'}
                    onChange={(selectionInputState) =>
                      updateTranslation({ selectionInputState })
                    }
                  />
                </SettingRow>
                <SettingRow label="截图翻译时">
                  <InputStateSegmented
                    label="截图翻译时原文输入框状态"
                    value={translation.screenshotInputState ?? 'last'}
                    onChange={(screenshotInputState) =>
                      updateTranslation({ screenshotInputState })
                    }
                  />
                </SettingRow>
              </SettingsGroup>
            </>
          ),
        },
        {
          id: 'behavior',
          label: '翻译行为',
          content: (
            <SettingsToggleGrid>
              <ToggleRow
                label="自动翻译"
                description="停止输入 0.5 秒后自动翻译"
                checked={translation.autoTranslate}
                onChange={(autoTranslate) => updateTranslation({ autoTranslate })}
              />
              <ToggleRow
                label="增量翻译"
                description="边输入边翻译，间隔缩短到 0.15 秒"
                checked={translation.incrementalTranslation}
                onChange={(incrementalTranslation) =>
                  updateTranslation({ incrementalTranslation })
                }
              />
              <ToggleRow
                label="翻译后自动复制"
                description="全部完成后复制第一条译文"
                checked={translation.autoCopy}
                onChange={(autoCopy) => updateTranslation({ autoCopy })}
              />
              <ToggleRow
                label="保留原文换行"
                description="关闭时把换行合并为空格再翻译"
                checked={translation.preserveLineBreaks}
                onChange={(preserveLineBreaks) =>
                  updateTranslation({ preserveLineBreaks })
                }
              />
              <ToggleRow
                label="结果窗口置顶"
                description="窗口显示在其他应用之上"
                checked={translation.windowAlwaysOnTop}
                onChange={(windowAlwaysOnTop) =>
                  updateTranslation({ windowAlwaysOnTop })
                }
              />
              <ToggleRow
                label="失去焦点时隐藏"
                description="切换到其他窗口时自动隐藏"
                checked={translation.hideOnBlur}
                onChange={(hideOnBlur) => updateTranslation({ hideOnBlur })}
              />
            </SettingsToggleGrid>
          ),
        },
      ]}
    />
  );
}

function SelectField({
  value,
  options,
  onChange,
  className = 'w-[200px]',
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <CustomSelect value={value} options={options} onChange={onChange} />
    </div>
  );
}

function PositionSelect({
  value,
  onChange,
}: {
  value: ResultWindowPosition;
  onChange: (value: ResultWindowPosition) => void;
}) {
  return (
    <SelectField
      value={value}
      options={POSITION_OPTIONS}
      onChange={(next) => onChange(next as ResultWindowPosition)}
    />
  );
}

function InputStateSegmented({
  label,
  value,
  onChange,
}: {
  label: string;
  value: TranslationInputState;
  onChange: (value: TranslationInputState) => void;
}) {
  return (
    <SettingsSegmented
      label={label}
      value={value}
      options={INPUT_STATE_OPTIONS}
      onChange={(next) => onChange(next as TranslationInputState)}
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

function RangeValue({ children, value }: { children: ReactNode; value: string }) {
  return (
    <div className="flex w-[240px] items-center gap-3">
      <div className="min-w-0 flex-1">{children}</div>
      <span className="min-w-[48px] text-right text-xs font-medium tabular-nums text-ink">
        {value}
      </span>
    </div>
  );
}
