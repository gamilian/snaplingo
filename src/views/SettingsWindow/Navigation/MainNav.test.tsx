// @vitest-environment happy-dom

import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettingsConfigStore } from '../../../stores/settingsConfigStore';
import { MainNav } from './MainNav';

describe('settings main navigation', () => {
  const mountedRoots: Array<ReturnType<typeof createRoot>> = [];

  beforeEach(() => {
    useSettingsConfigStore.setState({
      general: {
        language: 'zh-CN',
        theme: 'system',
        startOnBoot: false,
      },
      history: {
        autoCleanupEnabled: true,
        retentionDays: 30,
        maximumRecords: 5000,
        maximumFavorites: 1000,
      },
      updateHistorySettings: vi.fn(async () => {
        throw new Error('not called');
      }),
    });
  });

  afterEach(async () => {
    while (mountedRoots.length > 0) {
      const root = mountedRoots.pop();
      if (root) await act(async () => root.unmount());
    }
  });

  it('selects only OCR when the independent OCR page is active', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    mountedRoots.push(root);
    const onTabChange = vi.fn();

    await act(async () => {
      root.render(<MainNav activeTab="ocr" onTabChange={onTabChange} />);
    });

    expect([...container.querySelectorAll('[aria-current="page"]')].map((button) => button.textContent)).toEqual(['OCR']);
    const translation = [...container.querySelectorAll('button')].find((button) => button.textContent === '翻译');
    await act(async () => translation?.click());
    expect(onTabChange).toHaveBeenCalledWith('translation');
  });

  it('moves one persistent active indicator between navigation items', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    mountedRoots.push(root);

    await act(async () => {
      root.render(<MainNav activeTab="screenshot" onTabChange={vi.fn()} />);
    });
    const indicator = container.querySelector('.settings-nav-active-indicator');
    expect(indicator?.getAttribute('data-active-tab')).toBe('screenshot');

    await act(async () => {
      root.render(<MainNav activeTab="ocr" onTabChange={vi.fn()} />);
    });

    expect(container.querySelector('.settings-nav-active-indicator')).toBe(indicator);
    expect(indicator?.getAttribute('data-active-tab')).toBe('ocr');
  });

  it('lists settings and the library without a capacity panel', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    mountedRoots.push(root);

    await act(async () => {
      root.render(<MainNav activeTab="favorites" onTabChange={vi.fn()} />);
    });

    expect([...container.querySelectorAll('[aria-label="主导航"] button')].map((button) => button.textContent)).toEqual(['概览与快捷键', '截图', '翻译', 'OCR', '服务', '通用设置', '资料库']);
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('资料库');
    expect(container.textContent).not.toContain('收藏已用');
    expect(container.textContent).toContain('更改已自动保存');
  });

  it('shows the history total beside the library entry', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    mountedRoots.push(root);
    const library = {
      queryHistory: vi.fn(async () => ({ items: [], favoriteKeys: new Set<string>(), total: 1280 })),
    } as unknown as NonNullable<Parameters<typeof MainNav>[0]['library']>;

    await act(async () => {
      root.render(<MainNav activeTab="overview" onTabChange={vi.fn()} library={library} />);
    });

    const entries = container.querySelectorAll('[aria-label="主导航"] button');
    const entry = entries[entries.length - 1];
    expect(entry?.textContent).toContain('资料库');
    expect(entry?.querySelector('.settings-nav-count')?.textContent).toBe((1280).toLocaleString());
  });
});
