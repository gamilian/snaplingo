import type { ReactElement, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../useLocalizedText', async () => {
  const { translatorFor } = await import('../../localizedText');
  return { useLocalizedText: () => translatorFor(), currentUiText: translatorFor() };
});

import { ProviderCard, ProviderPricingTag, ProviderPrivacyTag, type ProviderMenuAction } from './ProviderCard';

describe('ProviderCard', () => {
  it('collects edit, test and delete into the overflow menu', () => {
    const view = ProviderCard({
      provider: {
        id: 'custom-gpt',
        name: 'gpt-5-mini',
        type: 'translation',
        status: 'active',
        isBuiltin: false,
        requiresApiKey: true,
      },
      onConfigure: vi.fn(),
      onTest: vi.fn(),
      onRemove: vi.fn(),
    });

    const [menu] = findElements(
      view,
      (element) => getElementName(element) === 'ProviderActionsMenu',
    );

    expect(menu.props.actions?.map((action) => action.label)).toEqual([
      '编辑',
      '测试联通',
      '删除',
    ]);
  });

  it('offers configuration instead of a switch for unconfigured providers', () => {
    const onConfigure = vi.fn();
    const view = ProviderCard({
      provider: {
        id: 'baidu-translate',
        name: '百度翻译',
        type: 'translation',
        status: 'unconfigured',
        isBuiltin: true,
        requiresApiKey: true,
      },
      onActivate: vi.fn(),
      onConfigure,
    });

    const [configure] = findElements(view, (element) => element.type === 'button' && textContent(element) === '去配置');
    configure.props.onClick?.();
    expect(onConfigure).toHaveBeenCalledOnce();
    expect(findElements(view, (element) => element.props.role === 'switch')).toHaveLength(0);
  });

  it('selects single-choice providers with a radio', () => {
    const onActivate = vi.fn();
    const view = ProviderCard({
      provider: {
        id: 'paddle-ocr', name: 'PaddleOCR', type: 'ocr', status: 'inactive',
        isBuiltin: true, requiresApiKey: false,
      },
      onActivate,
      single: true,
    });

    const [radio] = findElements(view, (element) => element.props.role === 'radio');
    expect(radio.props['aria-checked']).toBe(false);
    radio.props.onClick?.();
    expect(onActivate).toHaveBeenCalledOnce();
  });

  it('marks free endpoints separately from credential-based free quotas', () => {
    const pricing = (id: string, type: 'translation' | 'ocr') => ProviderPricingTag({
      provider: {
        id,
        name: id,
        type,
        status: 'inactive',
        isBuiltin: true,
        requiresApiKey: id.includes('cloud') || id.includes('ocr') || id.includes('baidu'),
      },
    });

    expect(textContent(pricing('youdao-translate', 'translation'))).toBe('注册试用');
    expect(textContent(pricing('microsoft-translate', 'translation'))).toBe('免费接口');
    expect(textContent(pricing('baidu-translate', 'translation'))).toBe('免费额度');
    expect(textContent(pricing('azure-vision-ocr', 'ocr'))).toBe('免费额度');
    expect(pricing('custom-llm', 'translation')).toBeNull();
  });

  it('labels whether provider input stays local or is sent to a service', () => {
    const provider = {
      id: 'system-ocr',
      name: 'System OCR',
      type: 'ocr' as const,
      status: 'active' as const,
      isBuiltin: true,
      requiresApiKey: false,
    };

    const privacy = (view: ReactNode) => findElements(
      view,
      (element) => getElementName(element) === 'ProviderPrivacyTag',
    )[0].props.isLocal;
    expect(privacy(ProviderCard({ provider: { ...provider, isLocal: true } }))).toBe(true);
    expect(privacy(ProviderCard({ provider }))).toBeFalsy();
    expect(textContent(ProviderPrivacyTag({ isLocal: true }))).toContain('本地');
    expect(textContent(ProviderPrivacyTag({}))).toContain('云端');
  });

  it('shows Youdao Zhiyun API details and configuration action when unconfigured', () => {
    const provider = {
      id: 'youdao-translate', name: '有道翻译', type: 'translation' as const,
      status: 'unconfigured' as const, isBuiltin: true, requiresApiKey: true,
    };

    const card = ProviderCard({ provider, onConfigure: () => {} });
    expect(textContent(card)).toContain('有道智云文本翻译 API');
    expect(textContent(card)).toContain('去配置');
    expect(textContent(ProviderPricingTag({ provider }))).toBe('注册试用');
  });

  it('shows the provider function without model execution details', () => {
    const provider = {
      id: 'paddle-ocr', name: 'PaddleOCR', type: 'ocr' as const,
      status: 'active' as const, isBuiltin: true, requiresApiKey: false,
      acceleration: { gpuEnabled: false, device: 'cpu' as const, fallbackReason: 'small · CPU · 识别后释放模型' },
    };
    const text = textContent(ProviderCard({ provider }));
    expect(text).toContain('离线文字识别');
    expect(text).not.toContain('small');
    expect(text).not.toContain('CPU');
    expect(text).not.toContain('识别后释放模型');
    expect(textContent(ProviderCard({ provider: { ...provider, acceleration: undefined } }))).toContain('离线文字识别');
  });
});

function textContent(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textContent).join('');
  if (!isElement(node)) return '';
  return textContent(node.props.children);
}

function findElements(
  root: ReactNode,
  predicate: (element: PageElement) => boolean,
): PageElement[] {
  const matches: PageElement[] = [];

  walk(root, (element) => {
    if (predicate(element)) {
      matches.push(element);
    }
  });

  return matches;
}

function walk(root: ReactNode, visit: (element: PageElement) => void) {
  if (isElement(root)) {
    visit(root);
  }

  for (const child of childNodes(root)) {
    walk(child, visit);
  }
}

function childNodes(node: ReactNode): ReactNode[] {
  if (Array.isArray(node)) {
    return node.flatMap(childNodes);
  }

  if (!isElement(node)) {
    return [];
  }

  const children = node.props.children;
  if (children === null || children === undefined) {
    return [];
  }

  return Array.isArray(children) ? children : [children];
}

function isElement(node: ReactNode): node is PageElement {
  return Boolean(node && typeof node === 'object' && 'props' in node);
}

function getElementName(element: PageElement): string {
  return typeof element.type === 'string'
    ? element.type
    : element.type.name || 'Anonymous';
}

type PageElement = ReactElement<{
  children?: ReactNode;
  title?: string;
  role?: string;
  isLocal?: boolean;
  actions?: ProviderMenuAction[];
  onClick?: () => void;
  'aria-checked'?: boolean;
}>;
