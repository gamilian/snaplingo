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
import { useLocalizedText, currentUiText } from '../../useLocalizedText';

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
  const tr = useLocalizedText();
  const isActive = provider.status === 'active';
  const unconfigured = provider.status === 'unconfigured';
  const canToggle = !unconfigured && Boolean(isActive ? onDeactivate : onActivate);
  const subtitle = providerSubtitle(provider);
  const displayName = provider.isBuiltin ? tr(provider.name) : provider.name;
  const actions: ProviderMenuAction[] = [];
  if (onConfigure) actions.push({ label: tr("编辑"), icon: <EditIcon />, onSelect: onConfigure });
  if (onTest) actions.push({ label: tr("测试联通"), icon: <PulseIcon />, onSelect: onTest });
  if (!provider.isBuiltin && onRemove) actions.push({ label: tr("删除"), icon: <TrashIcon />, onSelect: onRemove, danger: true });

  const handleToggle = () => {
    if (isActive) {
      onDeactivate?.();
      return;
    }

    onActivate?.();
  };

  let control: ReactNode = null;
  if (unconfigured && onConfigure) {
    control = <button type="button" className="provider-configure-button" onClick={onConfigure}>{tr("去配置")}</button>;
  } else if (single) {
    control = <button type="button" role="radio" aria-label={tr("使用 {0}", displayName)} aria-checked={isActive} disabled={!isActive && !onActivate} onClick={() => { if (!isActive) onActivate?.(); }} className="provider-radio" />;
  } else if (canToggle) {
    control = (
      <button type="button" role="switch" aria-label={tr("启用 {0}", displayName)} aria-checked={isActive} onClick={handleToggle} className={`relative h-[19px] w-8 shrink-0 rounded-full transition-colors ${isActive ? 'bg-accent' : 'bg-line-strong'}`}>
        <span className={`absolute left-[2px] top-[2px] h-[15px] w-[15px] rounded-full bg-white shadow-sm transition-transform ${isActive ? 'translate-x-[13px]' : ''}`} />
      </button>
    );
  } else if (isActive) {
    control = <span className="provider-tag provider-tag-accent">{tr("已启用")}</span>;
  }

  return (
    <div className="provider-card" data-provider-unconfigured={unconfigured || undefined}>
      {leadingSlot}
      <ProviderBrandIcon {...provider} />
      <div className="provider-card-text">
        <div className="provider-card-title">
          <h3 className="truncate">{displayName}</h3>
          {unconfigured ? <span className="provider-tag provider-tag-warn">{tr("未配置")}</span> : null}
        </div>
        <p className={`truncate${provider.endpoint ? ' is-endpoint' : ''}`}>{subtitle}</p>
      </div>
      <ProviderPrivacyTag isLocal={provider.isLocal} />
      <ProviderPricingTag provider={provider} />
      <span className="provider-card-control">{control}</span>
      {actions.length > 0
        ? <ProviderActionsMenu providerName={displayName} actions={actions} />
        : <span className="provider-menu-placeholder" aria-hidden="true" />}
    </div>
  );
}

export function ProviderPrivacyTag({ isLocal }: { isLocal?: boolean }) {
  const tr = useLocalizedText();
  return isLocal
    ? <span className="provider-tag provider-tag-good" title={tr("在本机处理，不会上传")}><ShieldIcon />{tr("本地")}</span>
    : <span className="provider-tag" title={tr("内容会发送到该服务")}><CloudIcon />{tr("云端")}</span>;
}

export function ProviderPricingTag({ provider }: { provider: Provider }) {
  const tr = useLocalizedText();
  const noKeyFreeIds = ['google-translate', 'youdao-translate', 'microsoft-translate'];
  const trialIds = ['niutrans'];
  const quotaFreeIds = [
    'baidu-translate',
    'baidu-ocr',
    'google-cloud-vision-ocr',
    'azure-vision-ocr',
    'google-cloud-translate',
  ];
  const isNoKeyFree = noKeyFreeIds.includes(provider.id);
  const isQuotaFree = quotaFreeIds.includes(provider.id);
  const isTrial = trialIds.includes(provider.id);
  if (!isNoKeyFree && !isQuotaFree && !isTrial) return null;

  return (
    <span
      className="provider-tag provider-tag-good"
      title={tr(isNoKeyFree
        ? "无需密钥的公开网页/演示接口，可能限流或调整"
        : isTrial
          ? "需要注册账号和 API Key；免费试用额度及资格以服务商当前政策为准"
          : "需注册账号和密钥；免费额度及规则以服务商当前政策为准")}
    >
      {tr(isNoKeyFree ? "免费接口" : isTrial ? "注册试用" : "免费额度")}
    </span>
  );
}

function ProviderActionsMenu({ providerName, actions }: { providerName: string; actions: ProviderMenuAction[] }) {
  const tr = useLocalizedText();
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
        aria-label={tr("{0} 更多操作", providerName)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={tr("更多操作")}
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
    return provider.isBuiltin ? currentUiText(provider.description) : provider.description;
  }

  switch (provider.id) {
    case 'paddle-ocr': {
      return currentUiText("离线文字识别 · {0}", provider.acceleration?.fallbackReason ?? currentUiText("small · CPU · 识别后释放模型"));
    }
    case 'google-translate':
      return 'https://translate.googleapis.com';
    case 'youdao-translate':
      return currentUiText("有道公开演示接口");
    case 'microsoft-translate':
      return 'https://www.bing.com/translator';
    case 'google-cloud-vision-ocr':
      return 'https://vision.googleapis.com';
    case 'google-cloud-translate':
      return 'https://translation.googleapis.com';
    case 'tencent-translate':
      return currentUiText("腾讯云机器翻译 TMT");
    case 'alibaba-translate':
      return currentUiText("阿里云机器翻译");
    case 'volcengine-translate':
      return currentUiText("火山引擎机器翻译");
    case 'niutrans':
      return currentUiText("小牛翻译 · API Key 接入");
    case 'deeplx':
      return currentUiText("DeepLX / 标准 DeepL");
    case 'baidu-translate':
      return currentUiText("百度翻译开放平台");
    case 'baidu-ocr':
      return currentUiText("百度智能云 OCR");
    case 'system-ocr':
      return currentUiText("系统内置文字识别");
    case 'tesseract':
      return currentUiText("本地 Tesseract 引擎");
    case 'system-tts':
      return currentUiText("系统语音合成");
    default:
      return provider.protocol ? currentUiText("{0} 兼容接口", protocolLabel(provider.protocol)) : currentUiText("已接入服务");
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
