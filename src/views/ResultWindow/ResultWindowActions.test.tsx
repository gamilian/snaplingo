// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import type { ResultWindowRuntime } from '../../application/result-window/runtime';
import { createInitialResultWindowState } from '../../application/result-window/projection';
import { useResultWindowStore } from '../../stores/resultWindowStore';
import { useProviderStore } from '../../stores/providerStore';
import { useSettingsConfigStore } from '../../stores/settingsConfigStore';
import ResultWindow from './ResultWindow';

const runtime = {
  getState: () => useResultWindowStore.getState(),
  favoriteTranslationResult: vi.fn(),
  favoriteTranslationResults: vi.fn(),
  favoriteOcrResult: vi.fn(),
  copyText: vi.fn(),
  updateSourceText: vi.fn(),
  changeSourceLanguage: vi.fn(),
  changeTargetLanguage: vi.fn(),
  swapTranslationLanguages: vi.fn(),
  updateOcrText: vi.fn(),
  clearOcrImage: vi.fn(),
  applyPayload: vi.fn(async () => undefined),
  loadTranslationProviders: vi.fn(),
  resizeStandaloneWindow: vi.fn(),
  setAlwaysOnTop: vi.fn(),
  close: vi.fn(),
  startFileOcr: vi.fn(),
  translate: vi.fn(),
  retryTranslationProvider: vi.fn(),
  beginDrag: vi.fn(async () => undefined),
} as unknown as ResultWindowRuntime;

async function renderResultWindow() {
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    root.render(<ResultWindow runtime={runtime} presentation="standalone" />);
  });
  return {
    container,
    unmount: async () => {
      await act(async () => root.unmount());
    },
  };
}

describe('result window text actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useResultWindowStore.setState(createInitialResultWindowState(), true);
    useSettingsConfigStore.setState({ translation: null, ocr: null });
    useProviderStore.setState({
      translationProviders: [],
      activeTranslationProviders: [],
      loadTranslationProviders: vi.fn(async () => undefined),
    });
  });

  it.each([
    ['ocr', null], ['ocr', 'frozen-image'], ['translation', null],
  ] as const)('keeps an animated recognition status visible in %s with preview %s', async (resultWindowMode, ocrImageBase64) => {
    useResultWindowStore.setState({ resultWindowVisible: true, resultWindowMode, ocrImageBase64, isOcrRunning: true });
    const view = await renderResultWindow();
    const status = view.container.querySelector('[role="status"]');
    expect(status?.textContent).toContain('正在识别图片');
    expect(status?.querySelector('.animate-spin')).not.toBeNull();
    await act(async () => useResultWindowStore.setState({ isOcrRunning: false, ocrError: 'Recognition unavailable' }));
    expect(view.container.querySelector('[role="status"]')).toBeNull();
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('Recognition unavailable');
    await view.unmount();
  });

  it('offers a session favorite action beside the translation source text actions', async () => {
    useResultWindowStore.setState({
      resultWindowVisible: true,
      resultWindowMode: 'translation',
      sourceText: 'hello',
      sourceLang: 'en',
      targetLang: 'zh-CN',
      providerTranslations: [
        {
          provider_id: 'google',
          translated_text: '你好',
          detected_language: 'en',
          confidence: null,
          status: 'success',
        },
        {
          provider_id: 'deeplx',
          translated_text: '您好',
          detected_language: 'en',
          confidence: null,
          status: 'success',
        },
      ],
    });

    const view = await renderResultWindow();
    const favoriteButtons = view.container.querySelectorAll<HTMLButtonElement>(
      '[aria-label="收藏"]',
    );

    expect(favoriteButtons).toHaveLength(3);
    await act(async () => favoriteButtons[0].click());
    expect(runtime.favoriteTranslationResults).toHaveBeenCalledWith({
      text: 'hello',
      sourceLang: 'en',
      targetLang: 'zh-CN',
      results: expect.arrayContaining([
        expect.objectContaining({ provider_id: 'google' }),
        expect.objectContaining({ provider_id: 'deeplx' }),
      ]),
    });
    await view.unmount();
  });

  it('keeps OCR text editable and translates the current recognized text', async () => {
    useResultWindowStore.setState({ resultWindowVisible: true, resultWindowMode: 'ocr', ocrText: 'edited recognition', ocrImageBase64: 'frozen-image' });
    const view = await renderResultWindow();
    const editor = view.container.querySelector<HTMLTextAreaElement>('[aria-label="识别结果"]');
    expect(editor?.readOnly).toBe(false);
    const translate = [...view.container.querySelectorAll('button')].find((button) => button.textContent?.trim() === '一键翻译');
    await act(async () => translate?.click());
    expect(runtime.applyPayload).toHaveBeenCalledWith({ mode: 'translation', origin: 'ocr', text: 'edited recognition', autoTranslate: true });
    await view.unmount();
  });

  it('offers speak, favorite, and copy actions for OCR text', async () => {
    useResultWindowStore.setState({
      resultWindowVisible: true,
      resultWindowMode: 'ocr',
      ocrText: 'recognized text',
      ocrDetectedLanguage: 'en-US',
    });

    const view = await renderResultWindow();

    expect(view.container.textContent).toContain('识别语言：en-US');
    expect(view.container.querySelector('[aria-label="朗读"]')).not.toBeNull();
    expect(view.container.querySelector('[aria-label="收藏"]')).not.toBeNull();
    expect(view.container.querySelector('[aria-label="复制"]')).not.toBeNull();
    await view.unmount();
  });

  it.each(['translation', 'ocr'] as const)(
    'starts dragging the standalone %s window from a primary header press',
    async (resultWindowMode) => {
      useResultWindowStore.setState({
        resultWindowVisible: true,
        resultWindowMode,
      });
      const view = await renderResultWindow();
      const handle = view.container.querySelector<HTMLElement>('.cursor-move')!;

      await act(async () => {
        handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }));
      });
      expect(runtime.beginDrag).not.toHaveBeenCalled();
      await act(async () => {
        handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      });
      expect(runtime.beginDrag).toHaveBeenCalledOnce();

      await view.unmount();
    },
  );

  it('delegates translation workflow to the application runtime', async () => {
    useResultWindowStore.setState({
      resultWindowVisible: true,
      resultWindowMode: 'translation',
      sourceText: 'hello',
      sourceLang: 'en',
      targetLang: 'zh-CN',
    });
    const view = await renderResultWindow();
    const retryButton = view.container.querySelector<HTMLButtonElement>(
      '[aria-label="重试"]',
    );
    expect(retryButton).not.toBeNull();

    await act(async () => retryButton?.click());

    expect(runtime.translate).toHaveBeenCalledWith({
      text: 'hello',
      sourceLang: 'en',
      targetLang: 'zh-CN',
    });
    await view.unmount();
  });

  it('resizes the standalone window after a provider result is collapsed', async () => {
    const observers: Array<{
      callback: ResizeObserverCallback;
      targets: Element[];
    }> = [];
    class TestResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        observers.push({ callback, targets: [] });
      }

      observe(target: Element) {
        const observer = observers[observers.length - 1];
        observer?.targets.push(target);
      }

      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    useResultWindowStore.setState({
      resultWindowVisible: true,
      resultWindowMode: 'translation',
      providerTranslations: [
        {
          provider_id: 'google',
          translated_text: '你好',
          detected_language: 'en',
          confidence: null,
          status: 'success',
        },
      ],
    });

    const view = await renderResultWindow();
    const resultsList = view.container.querySelector('.space-y-3');
    const collapseButton = view.container.querySelector<HTMLButtonElement>(
      '[aria-label="收起"]',
    );
    expect(resultsList).not.toBeNull();
    expect(collapseButton).not.toBeNull();

    const resultsObserver = observers.find(({ targets }) =>
      targets.includes(resultsList!),
    );
    expect(resultsObserver).toBeDefined();
    Object.defineProperty(resultsList!, 'offsetHeight', {
      configurable: true,
      value: 36,
    });
    vi.mocked(runtime.resizeStandaloneWindow).mockClear();

    await act(async () => {
      collapseButton?.click();
      resultsObserver?.callback([], {} as ResizeObserver);
    });

    expect(runtime.resizeStandaloneWindow).toHaveBeenCalled();
    await view.unmount();
    vi.unstubAllGlobals();
  });

  it.each(['translation', 'ocr'] as const)(
    'keeps the %s page open when the OCR picker takes focus',
    async (resultWindowMode) => {
      useSettingsConfigStore.setState({ translation: {
        defaultSourceLang: 'auto', defaultTargetLang: 'zh-CN', autoTranslate: true,
        autoCopy: false, preserveLineBreaks: true, incrementalTranslation: false,
        windowAlwaysOnTop: true, hideOnBlur: true,
      } });
      useResultWindowStore.setState({ resultWindowVisible: true, resultWindowMode });
      const now = vi.spyOn(performance, 'now').mockReturnValue(0);
      const view = await renderResultWindow();
      now.mockReturnValue(400);
      // Native picker focus can change before React commits the next render.
      useResultWindowStore.setState({ isSelectingOcrFile: true });
      await act(async () => window.dispatchEvent(new Event('blur')));
      expect(runtime.close).not.toHaveBeenCalled();
      await act(async () => useResultWindowStore.setState({ isSelectingOcrFile: false }));
      await act(async () => window.dispatchEvent(new Event('blur')));
      expect(runtime.close).toHaveBeenCalledWith('standalone');
      now.mockRestore();
      await view.unmount();
    },
  );

  it.each(['translation', 'ocr'] as const)(
    'hides an unpinned standalone %s result after it loses focus',
    async (resultWindowMode) => {
      useSettingsConfigStore.setState({
        translation: {
          defaultSourceLang: 'auto',
          defaultTargetLang: 'zh-CN',
          autoTranslate: true,
          autoCopy: false,
          preserveLineBreaks: true,
          incrementalTranslation: false,
          windowAlwaysOnTop: true,
          hideOnBlur: true,
        },
      });
      useResultWindowStore.setState({
        resultWindowVisible: true,
        resultWindowMode,
      });
      const now = vi.spyOn(performance, 'now').mockReturnValue(0);
      const view = await renderResultWindow();
      now.mockReturnValue(400);

      await act(async () => window.dispatchEvent(new Event('blur')));

      expect(runtime.close).toHaveBeenCalledWith('standalone');
      now.mockRestore();
      await view.unmount();
    },
  );

  it.each(['translation', 'ocr'] as const)(
    'keeps an unpinned standalone %s result visible when dragging briefly loses focus',
    async (resultWindowMode) => {
      useSettingsConfigStore.setState({
        translation: {
          defaultSourceLang: 'auto',
          defaultTargetLang: 'zh-CN',
          autoTranslate: true,
          autoCopy: false,
          preserveLineBreaks: true,
          incrementalTranslation: false,
          windowAlwaysOnTop: true,
          hideOnBlur: true,
        },
      });
      useResultWindowStore.setState({
        resultWindowVisible: true,
        resultWindowMode,
      });
      let finishDrag!: () => void;
      vi.mocked(runtime.beginDrag).mockReturnValue(
        new Promise<void>((resolve) => {
          finishDrag = resolve;
        }),
      );
      const now = vi.spyOn(performance, 'now').mockReturnValue(0);
      const view = await renderResultWindow();
      const handle = view.container.querySelector<HTMLElement>('.cursor-move')!;

      await act(async () => {
        handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      });
      now.mockReturnValue(400);
      await act(async () => window.dispatchEvent(new Event('blur')));

      expect(runtime.close).not.toHaveBeenCalled();

      await act(async () => finishDrag());
      await act(async () => window.dispatchEvent(new Event('blur')));

      expect(runtime.close).toHaveBeenCalledWith('standalone');
      now.mockRestore();
      vi.mocked(runtime.beginDrag).mockReset().mockResolvedValue(undefined);
      await view.unmount();
    },
  );
});
