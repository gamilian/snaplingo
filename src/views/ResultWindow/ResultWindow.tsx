import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { useResultWindowProjection } from '../../stores/resultWindowStore';
import { translationFavoriteKey } from '../../application/favorites/identity';
import {
  getTranslationLanguageDisplayName,
  getTranslationLanguageSelectLabel,
  resolveTranslationRequestLanguages,
  TRANSLATION_LANGUAGES,
} from '../../application/translation/languages';
import TranslationCard from './TranslationCard';
import { CustomSelect } from '../../components/common/CustomSelect';
import { ProviderBrandIcon } from '../../components/common/ProviderBrandIcon';
import type { Provider } from '../../application/settings/configuration';
import { getTranslationProviderDisplayName } from './translationProviderDisplayName';
import IconActionButton from '../../components/common/IconActionButton';
import ResultWindowScrollArea from './ResultWindowScrollArea';
import { ocrCopyTokens } from '../../application/ocr/textProcessing';
import {
  resultWindowContentClassName,
  resultWindowAdaptiveTextStyle,
  resultWindowContainerClassName,
  resultWindowHeaderDragHandleClassName,
  autosizeResultWindowTextArea,
  measureResultWindowTextMirrorHeight,
  resultWindowOcrContentClassName,
  resultWindowOcrFullTextBoxClassName,
  resultWindowOcrImageActionButtonClassName,
  resultWindowOcrImagePanelClassName,
  resultWindowOcrPanelHeight,
  resultWindowOcrResultStackClassName,
  resultWindowOcrResultTextAreaClassName,
  resultWindowOcrTokenButtonClassName,
  resultWindowPanelClassName,
  resultWindowPinButtonClassName,
  resultWindowResultsSectionClassName,
  resultWindowResultsListClassName,
  resultWindowTranslationMeasuredPanelHeight,
  resultWindowTranslationSubtitle,
  resultWindowTextAreaClassName,
  resultWindowTextAreaMinHeightPx,
  resultWindowTextMirrorContent,
  resultWindowTextAreaRows,
  resultWindowTextBoxClassName,
  resultWindowTranslationLayout,
  shouldCloseFromContainerClick,
  shouldCloseFromEscapeKey,
  shouldCloseFromWindowBlur,
} from './presentation';
import {
  ClearTextIcon,
  CloseIcon,
  CopyIcon,
  FavoriteIcon,
  ForwardIcon,
  PinIcon,
  RetryIcon,
  SwapIcon,
  UploadIcon,
  VolumeIcon,
} from './icons';
import {
  ResultWindowRuntimeProvider,
  useResultWindowRuntime,
} from './runtimeContext';
import type {
  ResultWindowPresentation,
  ResultWindowRuntime,
} from '../../application/result-window/runtime';
import {
  rememberSourceInputCollapsed,
  resolveSourceInputCollapsed,
} from './sourceInputState';
import { useLocalizedText } from '../useLocalizedText';
import { translatorFor } from '../localizedText';

interface ResultWindowProps {
  presentation?: ResultWindowPresentation;
  runtime: ResultWindowRuntime;
}

function Header({
  mode,
  ocrProvider,
  subtitle,
  busy,
  isPinned,
  onTogglePinned,
  onStartDrag,
  onClose,
}: {
  mode: 'translation' | 'ocr';
  ocrProvider?: Provider | null;
  subtitle: string;
  busy: boolean;
  isPinned: boolean;
  onTogglePinned: () => void;
  onStartDrag?: () => void;
  onClose: () => void;
}) {
  const tr = useLocalizedText();
  const isOcr = mode === 'ocr';
  const isDraggable = Boolean(onStartDrag);

  return (
    <div className="result-window-header grid min-h-12 grid-cols-[28px_minmax(0,1fr)_28px] items-center gap-2 border-b border-line bg-surface px-3">
      <IconActionButton
        onClick={onTogglePinned}
        className={resultWindowPinButtonClassName(isPinned)}
        title={isPinned ? tr("取消固定") : tr("固定窗口")}
        aria-pressed={isPinned}
        tooltipPlacement="bottom"
      >
        <PinIcon className="h-[18px] w-[18px]" />
      </IconActionButton>

      <div
        className={resultWindowHeaderDragHandleClassName(isDraggable)}
        onMouseDown={(event) => {
          if (!onStartDrag || event.button !== 0) return;

          event.preventDefault();
          onStartDrag();
        }}
      >
        <div className="flex min-w-0 items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap">
          <h2 className="shrink-0 text-sm font-semibold leading-tight text-ink">
            {isOcr ? 'OCR' : tr("翻译")}
          </h2>
          {isOcr && ocrProvider && <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[5px] bg-good-soft px-1.5 text-[11px] font-medium text-good"><ProviderBrandIcon {...ocrProvider} small />{ocrProvider.name}</span>}
          <span role={busy ? 'status' : undefined} aria-live={busy ? 'polite' : undefined} className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs text-muted">
            {busy && <span aria-hidden="true" className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-accent border-t-transparent" />}
            {subtitle}
          </span>
        </div>
      </div>

      <IconActionButton
        onClick={onClose}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink"
        title={tr("关闭")}
        tooltipPlacement="bottom"
      >
        <CloseIcon className="h-[18px] w-[18px]" />
      </IconActionButton>
    </div>
  );
}

function LanguageSelect({
  options,
  value,
  onChange,
  selectedLabel,
  buttonClassName = 'h-9 rounded-xl border-line py-0 text-card font-semibold shadow-none hover:shadow-none',
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  selectedLabel?: string;
  buttonClassName?: string;
}) {
  return (
    <CustomSelect
      options={options}
      value={value}
      onChange={onChange}
      selectedLabel={selectedLabel}
      align="center"
      className="result-language-select min-w-0"
      buttonClassName={buttonClassName}
      menuClassName="rounded-xl"
    />
  );
}

function LanguageSwitcher({
  sourceLang,
  targetLang,
  onSourceChange,
  onTargetChange,
  onSwap,
}: {
  sourceLang: string;
  targetLang: string;
  onSourceChange: (value: string) => void;
  onTargetChange: (value: string) => void;
  onSwap: () => void;
}) {
  const tr = useLocalizedText();
  const english = tr === translatorFor('en');
  const mergedSelectButtonClassName =
    'h-9 rounded-none !border-0 !bg-transparent py-0 text-card font-semibold !shadow-none !ring-0 hover:!border-transparent hover:!bg-transparent hover:!shadow-none';

  return (
    <div className="grid h-10 flex-none grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)] items-center overflow-visible rounded-xl border border-line bg-sunken/90">
      <LanguageSelect
        options={TRANSLATION_LANGUAGES.map((lang) => ({
          value: lang.code,
          label: english ? lang.englishName : getTranslationLanguageSelectLabel(lang.code),
        }))}
        value={sourceLang}
        onChange={onSourceChange}
        selectedLabel={tr(getTranslationLanguageDisplayName(sourceLang))}
        buttonClassName={mergedSelectButtonClassName}
      />
      <IconActionButton
        onClick={onSwap}
        className="grid h-full w-full place-items-center text-muted transition-colors duration-150 hover:bg-surface"
        title={tr("切换语言")}
        tooltipPlacement="bottom"
      >
        <SwapIcon className="h-4 w-4" />
      </IconActionButton>
      <LanguageSelect
        options={TRANSLATION_LANGUAGES.map((lang) => ({
          value: lang.code,
          label: english ? lang.englishName : getTranslationLanguageSelectLabel(lang.code),
        }))}
        value={targetLang}
        onChange={onTargetChange}
        selectedLabel={tr(getTranslationLanguageDisplayName(targetLang))}
        buttonClassName={mergedSelectButtonClassName}
      />
    </div>
  );
}

export default function ResultWindow({ runtime, ...props }: ResultWindowProps) {
  return (
    <ResultWindowRuntimeProvider runtime={runtime}>
      <ResultWindowContent {...props} />
    </ResultWindowRuntimeProvider>
  );
}

function ResultWindowContent({
  presentation = 'overlay',
}: Omit<ResultWindowProps, 'runtime'>) {
  const tr = useLocalizedText();
  const runtime = useResultWindowRuntime();
  const {
    sourceText,
    sourceLang,
    targetLang,
    providerTranslations,
    isTranslating,
    ocrText,
    ocrConfidence,
    ocrDetectedLanguage,
    ocrImageBase64,
    isOcrRunning,
    isSelectingOcrFile,
    presentationRequestId,
    ocrError,
    resultWindowVisible,
    resultWindowMode,
    resultWindowOrigin,
    translationProviders,
    ocrProvider,
    translationSettings,
    ocrSettings,
  } = useResultWindowProjection();

  const resultWindowPanelRef = useRef<HTMLDivElement>(null);
  const isResultWindowDraggingRef = useRef(false);
  const sourceTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const sourceTextMirrorRef = useRef<HTMLDivElement>(null);
  const ocrImageTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const ocrTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const translationSourceBoxRef = useRef<HTMLDivElement>(null);
  const translationLanguageSwitcherRef = useRef<HTMLDivElement>(null);
  const translationResultsListRef = useRef<HTMLDivElement>(null);
  const [sourceTextAreaHeightPx, setSourceTextAreaHeightPx] = useState<
    number | undefined
  >(undefined);
  const [measuredTranslationPanelHeightPx, setMeasuredTranslationPanelHeightPx] =
    useState<number | undefined>(undefined);
  const [isResultWindowPinned, setResultWindowPinned] = useState(false);
  const [isSourceInputCollapsed, setSourceInputCollapsed] = useState(false);
  const [favoritedOcrSignature, setFavoritedOcrSignature] = useState<string | null>(
    null,
  );
  const [isOcrFavoritePending, setOcrFavoritePending] = useState(false);
  const [favoritedTranslationKeys, setFavoritedTranslationKeys] = useState(
    () => new Set<string>(),
  );
  const [isTranslationFavoritePending, setTranslationFavoritePending] =
    useState(false);

  useLayoutEffect(() => {
    if (!resultWindowVisible || resultWindowMode !== 'translation') return;

    const setting =
      resultWindowOrigin === 'selection'
        ? translationSettings?.selectionInputState
        : resultWindowOrigin === 'screenshot'
          ? translationSettings?.screenshotInputState
          : 'expanded';
    setSourceInputCollapsed(
      resolveSourceInputCollapsed(resultWindowOrigin, setting),
    );
  }, [
    resultWindowMode,
    resultWindowOrigin,
    resultWindowVisible,
    translationSettings?.screenshotInputState,
    translationSettings?.selectionInputState,
  ]);

  const updateSourceInputCollapsed = useCallback(
    (collapsed: boolean) => {
      setSourceInputCollapsed(collapsed);
      rememberSourceInputCollapsed(resultWindowOrigin, collapsed);
    },
    [resultWindowOrigin],
  );
  const sourceTextStyle = useMemo(
    () => resultWindowAdaptiveTextStyle(sourceText, 'source'),
    [sourceText],
  );
  const ocrTextStyle = useMemo(
    () => resultWindowAdaptiveTextStyle(ocrText, 'ocr'),
    [ocrText],
  );
  const ocrTokens = useMemo(() => ocrCopyTokens(ocrText), [ocrText]);
  const ocrFavoriteSignature = `${ocrImageBase64 ?? ''}\u0000${ocrText}`;
  const completedTranslationResults = useMemo(
    () =>
      providerTranslations.filter(
        (translation) =>
          translation.status === 'success' &&
          translation.translated_text.trim().length > 0,
      ),
    [providerTranslations],
  );
  const translationLayout = useMemo(
    () =>
      resultWindowTranslationLayout(
        providerTranslations.map((translation) => ({
          providerId: translation.provider_id,
          text: translation.translated_text,
          status: translation.status,
        })),
        sourceTextAreaHeightPx,
      ),
    [providerTranslations, sourceTextAreaHeightPx],
  );
  const resolvedTargetLanguage = useMemo(
    () =>
      resolveTranslationRequestLanguages(sourceText, sourceLang, targetLang)
        .targetLang,
    [sourceLang, sourceText, targetLang],
  );
  const translationResultFavoriteKey = useCallback(
    (result: (typeof completedTranslationResults)[number]) =>
      translationFavoriteKey({
        sourceText,
        sourceLang,
        targetLang: resolvedTargetLanguage,
        providerId: result.provider_id,
        translatedText: result.translated_text,
      }),
    [resolvedTargetLanguage, sourceLang, sourceText],
  );
  const areAllTranslationResultsFavorited =
    completedTranslationResults.length > 0 &&
    completedTranslationResults.every((result) =>
      favoritedTranslationKeys.has(translationResultFavoriteKey(result)),
    );
  const translationPanelHeightPx =
    measuredTranslationPanelHeightPx ?? translationLayout.windowHeightPx;
  const sourceTextAreaStyle =
    sourceTextAreaHeightPx === undefined
      ? sourceTextStyle
      : {
          ...sourceTextStyle,
          height: `${sourceTextAreaHeightPx}px`,
        };

  const updateSourceTextAreaHeight = useCallback(() => {
    const measuredHeight = measureResultWindowTextMirrorHeight(
      sourceTextMirrorRef.current,
      resultWindowTextAreaMinHeightPx('source'),
    );

    if (measuredHeight !== null) {
      setSourceTextAreaHeightPx((currentHeight) =>
        currentHeight === measuredHeight ? currentHeight : measuredHeight,
      );
    }
  }, []);

  const updateMeasuredTranslationPanelHeight = useCallback(() => {
    if (!resultWindowVisible || resultWindowMode !== 'translation') return;

    const sourceBox = translationSourceBoxRef.current;
    const languageSwitcher = translationLanguageSwitcherRef.current;
    if (!sourceBox || !languageSwitcher) return;

    const measuredHeight = resultWindowTranslationMeasuredPanelHeight({
      sourceBoxHeightPx: sourceBox.offsetHeight,
      languageSwitcherHeightPx: languageSwitcher.offsetHeight,
      resultsListHeightPx: translationResultsListRef.current?.offsetHeight,
      hasResults: providerTranslations.length > 0,
    });

    setMeasuredTranslationPanelHeightPx((currentHeight) =>
      currentHeight === measuredHeight ? currentHeight : measuredHeight,
    );
  }, [providerTranslations.length, resultWindowMode, resultWindowVisible]);

  const closeResultWindow = useCallback(() => {
    void runtime.close(presentation);
  }, [presentation, runtime]);

  const handleFavoriteOcr = useCallback(async () => {
    if (!ocrText.trim() || isOcrFavoritePending) return;

    setOcrFavoritePending(true);
    try {
      await runtime.favoriteOcrResult(ocrImageBase64, ocrText, ocrConfidence);
      setFavoritedOcrSignature(ocrFavoriteSignature);
    } catch (error) {
      console.error('Failed to favorite OCR result:', error);
    } finally {
      setOcrFavoritePending(false);
    }
  }, [
    isOcrFavoritePending,
    ocrFavoriteSignature,
    ocrImageBase64,
    ocrConfidence,
    ocrText,
    runtime,
  ]);

  const handleFavoriteTranslation = useCallback(async () => {
    if (
      completedTranslationResults.length === 0 ||
      isTranslationFavoritePending
    ) {
      return;
    }

    setTranslationFavoritePending(true);
    try {
      await runtime.favoriteTranslationResults({
        text: sourceText,
        sourceLang,
        targetLang,
        results: completedTranslationResults,
      });
      setFavoritedTranslationKeys((current) => {
        const next = new Set(current);
        completedTranslationResults.forEach((result) =>
          next.add(translationResultFavoriteKey(result)),
        );
        return next;
      });
    } catch (error) {
      console.error('Failed to favorite translation results:', error);
    } finally {
      setTranslationFavoritePending(false);
    }
  }, [
    completedTranslationResults,
    isTranslationFavoritePending,
    runtime,
    sourceLang,
    sourceText,
    targetLang,
    translationResultFavoriteKey,
  ]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (shouldCloseFromEscapeKey(e.key) && resultWindowVisible) {
        closeResultWindow();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [closeResultWindow, resultWindowVisible]);

  useEffect(() => {
    if (
      !resultWindowVisible ||
      !translationSettings?.hideOnBlur ||
      !shouldCloseFromWindowBlur(presentation, isResultWindowPinned)
    ) return;

    const visibleStartedAtMs = performance.now();
    const handleBlur = () => {
      if (isResultWindowDraggingRef.current || runtime.getState().isSelectingOcrFile) return;

      if (
        shouldCloseFromWindowBlur(
          presentation,
          isResultWindowPinned,
          performance.now() - visibleStartedAtMs,
        )
      ) {
        closeResultWindow();
      }
    };

    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [
    closeResultWindow,
    isResultWindowPinned,
    presentation,
    resultWindowVisible,
    translationSettings?.hideOnBlur,
  ]);

  useEffect(() => {
    if (presentation !== 'standalone' || !translationSettings) return;
    void runtime.setAlwaysOnTop(translationSettings.windowAlwaysOnTop);
  }, [presentation, runtime, translationSettings?.windowAlwaysOnTop]);

  useEffect(() => {
    if (resultWindowVisible) return;

    setResultWindowPinned(false);
    setMeasuredTranslationPanelHeightPx(undefined);
  }, [resultWindowVisible]);

  useEffect(() => {
    if (!resultWindowVisible || isSelectingOcrFile || presentation !== 'standalone') return;

    if (resultWindowMode === 'ocr') {
      const panel = resultWindowPanelRef.current;
      if (!panel) return;

      const updateOcrWindowHeight = () => {
        const availableHeight = window.screen?.availHeight || window.innerHeight;
        const panelHeight = resultWindowOcrPanelHeight(
          panel.scrollHeight,
          availableHeight,
        );

        void runtime.resizeStandaloneWindow({
          presentation,
          visible: resultWindowVisible,
          mode: 'ocr',
          origin: resultWindowOrigin,
          panelHeightPx: panelHeight,
        });
      };

      updateOcrWindowHeight();

      if (typeof ResizeObserver === 'undefined') return;

      const resizeObserver = new ResizeObserver(updateOcrWindowHeight);
      resizeObserver.observe(panel);

      return () => resizeObserver.disconnect();
    }

    const availableHeight = window.screen?.availHeight || window.innerHeight;
    const maximumWindowHeight = Math.floor(
      availableHeight * ((translationSettings?.maxWindowHeightRatio ?? 70) / 100),
    );
    void runtime.resizeStandaloneWindow({
      presentation,
      visible: resultWindowVisible,
      mode: 'translation',
      origin: resultWindowOrigin,
      panelHeightPx: Math.min(
        translationPanelHeightPx,
        Math.max(0, maximumWindowHeight - 16),
      ),
    });
  }, [
    ocrTokens.length,
    isSelectingOcrFile,
    presentationRequestId,
    ocrError,
    ocrImageBase64,
    ocrText,
    presentation,
    resultWindowMode,
    resultWindowOrigin,
    resultWindowVisible,
    ocrSettings?.windowPosition,
    translationSettings?.inputWindowPosition,
    translationSettings?.maxWindowHeightRatio,
    translationSettings?.selectionWindowPosition,
    translationPanelHeightPx,
  ]);

  useEffect(() => {
    if (!resultWindowVisible) return;

    void runtime.loadTranslationProviders();
  }, [resultWindowVisible, runtime]);

  useLayoutEffect(() => {
    if (!resultWindowVisible) return;

    updateSourceTextAreaHeight();
  }, [resultWindowVisible, sourceText, sourceTextStyle, updateSourceTextAreaHeight]);

  useLayoutEffect(() => {
    if (!resultWindowVisible) return;

    const sourceBox = translationSourceBoxRef.current;
    if (!sourceBox || typeof ResizeObserver === 'undefined') return;

    const resizeObserver = new ResizeObserver(() => {
      updateSourceTextAreaHeight();
      updateMeasuredTranslationPanelHeight();
    });
    resizeObserver.observe(sourceBox);

    return () => resizeObserver.disconnect();
  }, [
    resultWindowVisible,
    updateMeasuredTranslationPanelHeight,
    updateSourceTextAreaHeight,
  ]);

  useLayoutEffect(() => {
    if (!resultWindowVisible) return;

    const resultsList = translationResultsListRef.current;
    if (!resultsList || typeof ResizeObserver === 'undefined') return;

    const resizeObserver = new ResizeObserver(
      updateMeasuredTranslationPanelHeight,
    );
    resizeObserver.observe(resultsList);

    return () => resizeObserver.disconnect();
  }, [resultWindowVisible, updateMeasuredTranslationPanelHeight]);

  useLayoutEffect(() => {
    if (!resultWindowVisible) return;

    autosizeResultWindowTextArea(ocrImageTextAreaRef.current, {
      minHeightPx: resultWindowTextAreaMinHeightPx('ocr'),
      textStyle: ocrTextStyle,
    });
    autosizeResultWindowTextArea(ocrTextAreaRef.current, {
      minHeightPx: resultWindowTextAreaMinHeightPx('ocr'),
      textStyle: ocrTextStyle,
    });
  }, [ocrText, ocrTextStyle, resultWindowVisible]);

  useLayoutEffect(() => {
    if (!resultWindowVisible) return;

    updateMeasuredTranslationPanelHeight();
  }, [
    isSourceInputCollapsed,
    measuredTranslationPanelHeightPx,
    ocrImageBase64,
    ocrText,
    providerTranslations,
    resultWindowMode,
    resultWindowVisible,
    sourceTextAreaHeightPx,
    updateMeasuredTranslationPanelHeight,
  ]);

  if (!resultWindowVisible) return null;

  const handleOverlayClick = (e: MouseEvent<HTMLDivElement>) => {
    if (
      shouldCloseFromContainerClick(
        presentation,
        e.target,
        e.currentTarget,
        isResultWindowPinned,
      )
    ) {
      closeResultWindow();
    }
  };

  const handleStartDrag = () => {
    isResultWindowDraggingRef.current = true;
    const finishDrag = () => {
      isResultWindowDraggingRef.current = false;
    };
    void runtime.beginDrag().then(finishDrag, finishDrag);
  };

  const handleTranslate = () => {
    void runtime.translate({ text: sourceText, sourceLang, targetLang });
  };

  const handleUploadImage = () => {
    void runtime.startFileOcr();
  };

  const isOcrMode = resultWindowMode === 'ocr';
  const translationSubtitle = resultWindowTranslationSubtitle(
    providerTranslations,
    isTranslating,
    tr,
  );
  const ocrSubtitle = isOcrRunning
    ? tr("正在识别图片…")
    : ocrText
      ? tr("已识别 {0} 个字符{1}", ocrText.length, ocrSettings?.showConfidence && ocrConfidence !== null
            ? tr(" · 置信度 {0}%", Math.round(ocrConfidence * 100))
            : '')
      : tr("等待上传");
  const detectedSourceLanguage =
    providerTranslations.find((translation) => translation.detected_language)
      ?.detected_language || (sourceLang !== 'auto' ? sourceLang : 'auto');
  const translationPanelHeight =
    presentation === 'overlay'
      ? `min(${translationPanelHeightPx}px, 90vh)`
      : `${translationPanelHeightPx}px`;
  const panelStyle = isOcrMode
    ? { height: 'auto' }
    : { height: translationPanelHeight };
  const ocrErrorMessage = ocrError ? (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm font-medium text-red-700">
      {ocrError}
    </div>
  ) : null;

  return (
    <div
      className={resultWindowContainerClassName(presentation, {
        fitContent: isOcrMode,
      })}
      onClick={handleOverlayClick}
    >
      <div
        ref={resultWindowPanelRef}
        className={resultWindowPanelClassName(presentation, {
          fitContent: isOcrMode,
        })}
        style={panelStyle}
      >
        <Header
          mode={isOcrMode ? 'ocr' : 'translation'}
          ocrProvider={ocrProvider}
          subtitle={isOcrRunning ? tr("正在识别图片…") : isOcrMode ? ocrSubtitle : translationSubtitle}
          busy={isOcrRunning || isTranslating}
          isPinned={isResultWindowPinned}
          onTogglePinned={() => setResultWindowPinned((isPinned) => !isPinned)}
          onStartDrag={presentation === 'standalone' ? handleStartDrag : undefined}
          onClose={closeResultWindow}
        />

        {isOcrMode ? (
          <ResultWindowScrollArea
            className={resultWindowOcrContentClassName()}
          >
            {ocrErrorMessage}
            {ocrDetectedLanguage && (
              <div className="mb-2 text-hint text-muted" title={tr("OCR 引擎实际使用的识别语言")}>
                {tr("识别语言：")}{ocrDetectedLanguage}
              </div>
            )}
            {ocrImageBase64 ? (
              <div className={resultWindowOcrResultStackClassName()}>
                <div className="ocr-source-card flex min-h-0 flex-col gap-2">
                  <div className="flex min-h-[18px] items-center justify-between gap-3">
                    <h3 className="text-card font-bold text-muted">{tr("原图")}</h3>
                  </div>
                  <div className={resultWindowOcrImagePanelClassName()}>
                    <img
                      src={
                        ocrImageBase64.startsWith('data:')
                          ? ocrImageBase64
                          : `data:image/png;base64,${ocrImageBase64}`
                      }
                      alt=""
                      className="block max-h-[220px] w-full object-contain"
                      draggable={false}
                    />
                  </div>
                  <button
                    type="button"
                    className={resultWindowOcrImageActionButtonClassName()}
                    onClick={handleUploadImage}
                    disabled={isOcrRunning}
                  >
                    <UploadIcon className="h-4 w-4" />
                    {isOcrRunning ? tr("识别中...") : tr("上传图片 OCR")}
                  </button>
                </div>

                <div className="ocr-result-column flex min-h-0 flex-col gap-3">
                  <div className="flex min-h-[18px] items-center justify-between gap-3">
                    <h3 className="text-card font-bold text-muted">{tr("识别结果")}</h3>
                    <button type="button" className="ocr-translate-button" disabled={!ocrText.trim() || isOcrRunning} onClick={() => void runtime.applyPayload({ mode: 'translation', text: ocrText, origin: 'ocr', autoTranslate: true })}>{tr("一键翻译")} <ForwardIcon className="ml-1 inline-block h-3.5 w-3.5 align-[-2px]" /></button>
                  </div>
                  <div className={resultWindowOcrFullTextBoxClassName()}>
                    <textarea
                      ref={ocrImageTextAreaRef}
                      value={ocrText}
                      aria-label={tr("识别结果")}
                      onChange={(event) => runtime.updateOcrText(event.currentTarget.value)}
                      placeholder={isOcrRunning ? tr("正在识别图片…") : tr("OCR 结果...")}
                      rows={resultWindowTextAreaRows(ocrText, 'ocr')}
                      className={resultWindowOcrResultTextAreaClassName()}
                      style={ocrTextStyle}
                    />
                    {ocrTokens.length > 0 && (
                      <div className="border-t border-line bg-sunken/60 px-3 py-2">
                        <div className="mb-2 flex min-h-[16px] items-center justify-between gap-3">
                          <span className="text-hint font-bold text-muted">
                            {tr("推荐复制片段")}
                          </span>
                          <span className="text-hint text-faint">
                            {ocrTokens.length} {tr("个")}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {ocrTokens.map((token) => (
                            <button
                              key={token.id}
                              type="button"
                              title={tr("复制{0}: {1}", tr(token.label), token.value)}
                              aria-label={tr("复制{0}: {1}", tr(token.label), token.value)}
                              className={resultWindowOcrTokenButtonClassName()}
                              onClick={() => {
                                void runtime.copyText(token.value);
                              }}
                            >
                              <span className="shrink-0 text-faint">
                                {tr(token.label)}
                              </span>
                              <span className="min-w-0 break-all">{token.value}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="flex min-h-8 items-center justify-between gap-3 border-t border-line bg-sunken/80 px-3 py-1.5">
                      <span className="text-hint text-faint">
                        {ocrText.length} {tr("字符")}
                      </span>
                      <div className="flex items-center gap-2">
                        <IconActionButton
                          title={tr("朗读")}
                          disabled={!ocrText.trim()}
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                          onClick={() => {
                            void runtime.speakText(ocrText);
                          }}
                        >
                          <VolumeIcon className="h-4 w-4" />
                        </IconActionButton>
                        <IconActionButton
                          title={
                            favoritedOcrSignature === ocrFavoriteSignature
                              ? tr("已收藏")
                              : tr("收藏")
                          }
                          aria-pressed={
                            favoritedOcrSignature === ocrFavoriteSignature
                          }
                          disabled={
                            !ocrText.trim() ||
                            isOcrFavoritePending ||
                            favoritedOcrSignature === ocrFavoriteSignature
                          }
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-amber-50 hover:text-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                          onClick={() => void handleFavoriteOcr()}
                        >
                          <FavoriteIcon
                            className="h-4 w-4"
                            fill={
                              favoritedOcrSignature === ocrFavoriteSignature
                                ? 'currentColor'
                                : 'none'
                            }
                          />
                        </IconActionButton>
                        <IconActionButton
                          title={tr("复制")}
                          disabled={!ocrText.trim()}
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                          onClick={() => {
                            void runtime.copyText(ocrText);
                          }}
                        >
                          <CopyIcon className="h-4 w-4" />
                        </IconActionButton>
                        <IconActionButton
                          title={tr("清空")}
                          disabled={!ocrText}
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                          onClick={() => {
                            runtime.updateOcrText('');
                            runtime.clearOcrImage();
                          }}
                        >
                          <ClearTextIcon className="h-4 w-4" />
                        </IconActionButton>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div className="flex min-h-[18px] items-center justify-between gap-3">
                    <label className="text-card font-bold text-muted">{tr("图片")}</label>
                    <span className="text-hint text-faint">PNG/JPG/WebP</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleUploadImage}
                    disabled={isOcrRunning}
                    className="grid min-h-[92px] w-full place-items-center rounded-xl border border-dashed border-line-strong bg-sunken px-3 py-3 text-center transition-colors duration-150 hover:border-emerald-300 hover:bg-emerald-50/30 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <span className="grid justify-items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-md bg-emerald-50 text-emerald-700">
                        <UploadIcon className="h-5 w-5" />
                      </span>
                      <span className="text-card font-semibold text-ink">
                        {isOcrRunning ? tr("识别中...") : tr("上传图片 OCR")}
                      </span>
                      <span className="text-hint text-muted">
                        {tr("选择一张图片后自动开始识别")}
                      </span>
                    </span>
                  </button>
                </div>

                <div className="min-h-0 space-y-3">
                  <div className="flex min-h-[18px] items-center justify-between gap-3">
                    <h3 className="text-card font-bold text-muted">{tr("识别文本")}</h3>
                    <span className="text-hint text-faint">
                      {ocrText ? tr("{0} 字符", ocrText.length) : tr("暂无文本")}
                    </span>
                  </div>
                  <div className={resultWindowTextBoxClassName()}>
                    <textarea
                      ref={ocrTextAreaRef}
                      value={ocrText}
                      aria-label={tr("识别结果")}
                      onChange={(event) => runtime.updateOcrText(event.currentTarget.value)}
                      rows={resultWindowTextAreaRows(ocrText, 'ocr')}
                      placeholder={isOcrRunning ? tr("正在识别图片…") : tr("OCR 结果...")}
                      className={resultWindowTextAreaClassName('ocr')}
                      style={ocrTextStyle}
                    />
                    <div className="flex min-h-8 items-center justify-between gap-3 border-t border-line bg-sunken/80 px-3 py-1.5">
                      <span className="text-hint text-faint">
                        {ocrText.length} {tr("字符")}
                      </span>
                      <div className="flex items-center gap-2">
                        <IconActionButton
                          title={tr("朗读")}
                          disabled={!ocrText.trim()}
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                          onClick={() => {
                            void runtime.speakText(ocrText);
                          }}
                        >
                          <VolumeIcon className="h-4 w-4" />
                        </IconActionButton>
                        <IconActionButton
                          title={
                            favoritedOcrSignature === ocrFavoriteSignature
                              ? tr("已收藏")
                              : tr("收藏")
                          }
                          aria-pressed={
                            favoritedOcrSignature === ocrFavoriteSignature
                          }
                          disabled={
                            !ocrText.trim() ||
                            isOcrFavoritePending ||
                            favoritedOcrSignature === ocrFavoriteSignature
                          }
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-amber-50 hover:text-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                          onClick={() => void handleFavoriteOcr()}
                        >
                          <FavoriteIcon
                            className="h-4 w-4"
                            fill={
                              favoritedOcrSignature === ocrFavoriteSignature
                                ? 'currentColor'
                                : 'none'
                            }
                          />
                        </IconActionButton>
                        <IconActionButton
                          title={tr("复制")}
                          disabled={!ocrText.trim()}
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                          onClick={() => {
                            void runtime.copyText(ocrText);
                          }}
                        >
                          <CopyIcon className="h-4 w-4" />
                        </IconActionButton>
                        <IconActionButton
                          title={tr("清空")}
                          disabled={!ocrText}
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                          onClick={() => runtime.updateOcrText('')}
                        >
                          <ClearTextIcon className="h-4 w-4" />
                        </IconActionButton>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </ResultWindowScrollArea>
        ) : (
          <ResultWindowScrollArea
            className={resultWindowContentClassName({
              reserveBottom: providerTranslations.length === 0,
            })}
          >
            <div ref={translationSourceBoxRef} className="flex-none">
              {ocrErrorMessage}
              {isSourceInputCollapsed ? (
                <button
                  type="button"
                  onClick={() => updateSourceInputCollapsed(false)}
                  className="flex h-10 w-full items-center justify-between gap-3 rounded-lg border border-line bg-sunken/80 px-3 text-left text-xs text-muted hover:bg-sunken"
                >
                  <span className="min-w-0 truncate">
                    {sourceText.trim() || tr("输入需要翻译的文本...")}
                  </span>
                  <span className="shrink-0 font-semibold text-accent-text">{tr("展开原文")}</span>
                </button>
              ) : (
                <div className={`${resultWindowTextBoxClassName()} relative`}>
                <div
                  ref={sourceTextMirrorRef}
                  aria-hidden="true"
                  className="invisible pointer-events-none absolute inset-x-0 top-0 whitespace-pre-wrap break-words px-3 py-2.5 text-card text-ink"
                  style={sourceTextStyle}
                >
                  {resultWindowTextMirrorContent(sourceText)}
                </div>
                <textarea
                  ref={sourceTextAreaRef}
                  value={sourceText}
                  onChange={(e) => runtime.updateSourceText(e.target.value)}
                  rows={resultWindowTextAreaRows(sourceText, 'source')}
                  placeholder={tr("输入需要翻译的文本...")}
                  className={resultWindowTextAreaClassName('source')}
                  style={sourceTextAreaStyle}
                />
                <div className="flex min-h-8 items-center justify-between gap-3 border-t border-line bg-sunken/80 px-3 py-1.5">
                  <span className="min-w-0 truncate text-hint text-faint">
                    {sourceText.length} {tr("字符 · 识别为")}{' '}
                    <span className="font-semibold text-accent-text">
                      {tr(getTranslationLanguageDisplayName(detectedSourceLanguage))}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => updateSourceInputCollapsed(true)}
                      className="h-7 shrink-0 whitespace-nowrap rounded-md px-2 text-hint font-semibold text-muted hover:bg-surface hover:text-ink"
                    >
                      {tr("折叠")}
                    </button>
                    <IconActionButton
                      title={
                        areAllTranslationResultsFavorited
                          ? tr("已收藏")
                          : tr("收藏")
                      }
                      aria-pressed={
                        areAllTranslationResultsFavorited
                      }
                      disabled={
                        completedTranslationResults.length === 0 ||
                        isTranslationFavoritePending ||
                        areAllTranslationResultsFavorited
                      }
                      className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-amber-50 hover:text-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                      onClick={() => void handleFavoriteTranslation()}
                    >
                      <FavoriteIcon
                        className="h-4 w-4"
                        fill={
                          areAllTranslationResultsFavorited
                            ? 'currentColor'
                            : 'none'
                        }
                      />
                    </IconActionButton>
                    <IconActionButton
                      title={tr("复制")}
                      disabled={!sourceText.trim()}
                      className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                      onClick={() => {
                        void runtime.copyText(sourceText);
                      }}
                    >
                      <CopyIcon className="h-4 w-4" />
                    </IconActionButton>
                    <IconActionButton
                      title={tr("朗读")}
                      disabled={!sourceText.trim()}
                      className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                      onClick={() => {
                        void runtime.speakText(
                          sourceText,
                          detectedSourceLanguage === 'auto'
                            ? undefined
                            : detectedSourceLanguage,
                        );
                      }}
                    >
                      <VolumeIcon className="h-4 w-4" />
                    </IconActionButton>
                    <IconActionButton
                      title={tr("重试")}
                      disabled={!sourceText.trim() || isTranslating}
                      className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                      onClick={handleTranslate}
                    >
                      <RetryIcon className="h-4 w-4" />
                    </IconActionButton>
                    <IconActionButton
                      title={tr("清空")}
                      disabled={!sourceText}
                      className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                      onClick={() => runtime.updateSourceText('')}
                    >
                      <ClearTextIcon className="h-4 w-4" />
                    </IconActionButton>
                  </div>
                </div>
                </div>
              )}
            </div>

            <div ref={translationLanguageSwitcherRef} className="flex-none">
              <LanguageSwitcher
                sourceLang={sourceLang}
                targetLang={targetLang}
                onSourceChange={runtime.changeSourceLanguage}
                onTargetChange={runtime.changeTargetLanguage}
                onSwap={runtime.swapTranslationLanguages}
              />
            </div>

            {providerTranslations.length > 0 && (
              <div className={resultWindowResultsSectionClassName()}>
                <div
                  ref={translationResultsListRef}
                  className={resultWindowResultsListClassName()}
                >
                  {providerTranslations.map((result) => (
                    <TranslationCard
                      key={result.provider_id}
                      providerId={result.provider_id}
                      providerName={getTranslationProviderDisplayName(
                        result.provider_id,
                        translationProviders,
                        tr,
                      )}
                      providerProtocol={translationProviders.find((provider) => provider.id === result.provider_id)?.protocol}
                      providerEndpoint={translationProviders.find((provider) => provider.id === result.provider_id)?.endpoint}
                      status={result.status}
                      text={result.error?.message ?? result.translated_text}
                      languageCode={resolvedTargetLanguage}
                      bodyHeightPx={
                        translationLayout.bodyHeightByProviderId[
                          result.provider_id
                        ] ?? 44
                      }
                      onRetry={
                        result.status !== 'error' || result.error?.retryable
                          ? () => {
                              void runtime.retryTranslationProvider(result.provider_id);
                            }
                          : undefined
                      }
                      onFavorite={() =>
                        runtime.favoriteTranslationResult({
                          text: sourceText,
                          sourceLang,
                          targetLang,
                          result,
                        }).then(() => {
                          setFavoritedTranslationKeys((current) =>
                            new Set(current).add(
                              translationResultFavoriteKey(result),
                            ),
                          );
                        })
                      }
                      isFavorite={favoritedTranslationKeys.has(
                        translationResultFavoriteKey(result),
                      )}
                      copyText={runtime.copyText}
                      speakText={runtime.speakText}
                    />
                  ))}
                </div>
              </div>
            )}
          </ResultWindowScrollArea>
        )}
      </div>
    </div>
  );
}
