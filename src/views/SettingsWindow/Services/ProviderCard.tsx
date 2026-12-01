import {
  CloudIcon,
  EditIcon,
  EllipsisIcon,
  PulseIcon,
  ShieldIcon,
  TrashIcon,
} from '../../../components/common/InterfaceIcons';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Provider } from '../../../stores/providerStore';
import { ProviderBrandIcon } from '../../../components/common/ProviderBrandIcon';

interface ProviderCardProps {
  provider: Provider;
  onActivate?: () => void;
  onDeactivate?: () => void;
  onConfigure?: () => void;
  onTest?: () => void;
  onRemove?: () => void;
  leadingSlot?: ReactNode;
  /** Single-choice services (OCR) are selected with a radio instead of a switch. */
  single?: boolean;
}

export interface ProviderMenuAction {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}

export function ProviderCard({
  provider,
  onActivate,
  onDeactivate,
  onConfigure,
  onTest,
  onRemove,
  leadingSlot,
  single = false,
}: ProviderCardProps) {
  const isActive = provider.status === 'active';
  const unconfigured = provider.status === 'unconfigured';
  const canToggle = !unconfigured && Boolean(isActive ? onDeactivate : onActivate);
  const subtitle = providerSubtitle(provider);
  const actions: ProviderMenuAction[] = [];
  if (onConfigure) actions.push({ label: '编辑', icon: <EditIcon />, onSelect: onConfigure });
  if (onTest) actions.push({ label: '测试联通', icon: <PulseIcon />, onSelect: onTest });
  if (!provider.isBuiltin && onRemove) actions.push({ label: '删除', icon: <TrashIcon />, onSelect: onRemove, danger: true });

  const handleToggle = () => {
    if (isActive) {
      onDeactivate?.();
      return;
    }

    onActivate?.();
  };

  let control: ReactNode = null;
  if (unconfigured && onConfigure) {
    control = <button type="button" className="provider-configure-button" onClick={onConfigure}>去配置</button>;
  } else if (single) {
    control = <button type="button" role="radio" aria-label={`使用 ${provider.name}`} aria-checked={isActive} disabled={!isActive && !onActivate} onClick={() => { if (!isActive) onActivate?.(); }} className="provider-radio" />;
  } else if (canToggle) {
    control = (
      <button type="button" role="switch" aria-label={`启用 ${provider.name}`} aria-checked={isActive} onClick={handleToggle} className={`relative h-[19px] w-8 shrink-0 rounded-full transition-colors ${isActive ? 'bg-accent' : 'bg-line-strong'}`}>
        <span className={`absolute left-[2px] top-[2px] h-[15px] w-[15px] rounded-full bg-white shadow-sm transition-transform ${isActive ? 'translate-x-[13px]' : ''}`} />
      </button>
    );
  } else if (isActive) {
    control = <span className="provider-tag provider-tag-accent">已启用</span>;
  }

  return (
    <div className="provider-card" data-provider-unconfigured={unconfigured || undefined}>
      {leadingSlot}
      <ProviderBrandIcon {...provider} />
      <div className="provider-card-text">
        <div className="provider-card-title">
          <h3 className="truncate">{provider.name}</h3>
          {unconfigured ? <span className="provider-tag provider-tag-warn">未配置</span> : null}
        </div>
        <p className={`truncate${provider.endpoint ? ' is-endpoint' : ''}`}>{subtitle}</p>
      </div>
      <ProviderPrivacyTag isLocal={provider.isLocal} />
      <span className="provider-card-control">{control}</span>
      {actions.length > 0
        ? <ProviderActionsMenu providerName={provider.name} actions={actions} />
        : <span className="provider-menu-placeholder" aria-hidden="true" />}
    </div>
  );
}

export function ProviderPrivacyTag({ isLocal }: { isLocal?: boolean }) {
  return isLocal
    ? <span className="provider-tag provider-tag-good" title="在本机处理，不会上传"><ShieldIcon />本地</span>
    : <span className="provider-tag" title="内容会发送到该服务"><CloudIcon />云端</span>;
}

function ProviderActionsMenu({ providerName, actions }: { providerName: string; actions: ProviderMenuAction[] }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="provider-menu" data-menu-open={open || undefined}>
      <button
        type="button"
        aria-label={`${providerName} 更多操作`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="更多操作"
        onClick={() => setOpen((value) => !value)}
        className="provider-menu-button"
      >
        <EllipsisIcon />
      </button>
      {open && (
        <div role="menu" className="provider-menu-list">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              className={action.danger ? 'is-danger' : undefined}
              onClick={() => {
                setOpen(false);
                action.onSelect();
              }}
            >
              {action.icon}
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function providerSubtitle(provider: Provider) {
  if (provider.endpoint) {
    return provider.endpoint;
  }

  if (provider.description) {
    return provider.description;
  }

  switch (provider.id) {
    case 'paddle-ocr': {
      return `离线文字识别 · ${provider.acceleration?.fallbackReason ?? 'small · CPU · 识别后释放模型'}`;
    }
    case 'google-translate':
      return 'https://translate.googleapis.com';
    case 'deeplx':
      return 'DeepLX / 标准 DeepL';
    case 'baidu-translate':
      return '百度翻译开放平台';
    case 'baidu-ocr':
      return '百度智能云 OCR';
    case 'system-ocr':
      return '系统内置文字识别';
    case 'tesseract':
      return '本地 Tesseract 引擎';
    case 'system-tts':
      return '系统语音合成';
    default:
      return provider.protocol ? `${protocolLabel(provider.protocol)} 兼容接口` : '已接入服务';
  }
}

function protocolLabel(protocol: string) {
  switch (protocol) {
    case 'openai':
      return 'OpenAI';
    case 'openai-responses':
      return 'OpenAI Responses';
    case 'anthropic':
      return 'Anthropic';
    case 'gemini':
      return 'Gemini';
    default:
      return protocol;
  }
}
