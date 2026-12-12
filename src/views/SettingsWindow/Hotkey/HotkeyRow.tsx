import { RetryIcon, CloseIcon } from '../../../components/common/InterfaceIcons';
import { HotkeyDisplay } from './HotkeyDisplay';
import IconActionButton from '../../../components/common/IconActionButton';
import { useLocalizedText } from '../../useLocalizedText';

interface HotkeyRowProps {
  label: string;
  value: string;
  description?: string;
  onRecord?: () => void;
  onClear?: () => void;
  onReset?: () => void;
  isRecording?: boolean;
  defaultValue?: string;
}

export function HotkeyRow({
  label,
  value,
  description,
  onRecord,
  onClear,
  onReset,
  isRecording = false,
  defaultValue
}: HotkeyRowProps) {
  const tr = useLocalizedText();
  const hasValue = value !== "未设置";
  const isModified = defaultValue && value !== defaultValue;

  return (
    <div className="settings-hotkey-row flex min-h-[58px] items-center justify-between gap-4 py-2.5 transition-colors hover:bg-sunken">
      <div className="min-w-0 flex-1">
        <div className="text-card font-semibold text-ink">{label}</div>
        {description && <div className="text-xs text-muted mt-1">{description}</div>}
      </div>
      <div className="flex shrink-0 items-center space-x-3">
        <HotkeyDisplay value={value} onClick={onRecord} isRecording={isRecording} />

        {/* 操作按钮组 - 始终显示 */}
        <div className="flex items-center space-x-1">
          {/* 恢复默认按钮 */}
          <IconActionButton
            onClick={onReset}
            disabled={!isModified}
            className={`
              w-7 h-7 flex items-center justify-center rounded transition-all duration-150
              ${isModified
                ? 'text-faint hover:text-accent-text hover:bg-accent-soft cursor-pointer'
                : 'text-faint cursor-not-allowed'
              }
            `}
            title={isModified ? tr("恢复默认值") : tr("已是默认值")}
          >
            <RetryIcon className="w-4 h-4" />
          </IconActionButton>

          {/* 删除按钮 */}
          <IconActionButton
            onClick={onClear}
            disabled={!hasValue}
            className={`
              w-7 h-7 flex items-center justify-center rounded transition-all duration-150
              ${hasValue
                ? 'text-faint hover:text-red-500 hover:bg-red-50 cursor-pointer'
                : 'text-faint cursor-not-allowed'
              }
            `}
            title={hasValue ? tr("清除快捷键") : tr("未设置快捷键")}
          >
            <CloseIcon className="w-4 h-4" />
          </IconActionButton>
        </div>
      </div>
    </div>
  );
}
