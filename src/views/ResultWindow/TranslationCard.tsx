import { useEffect, useState } from 'react';
import { ProviderBrandIcon } from '../../components/common/ProviderBrandIcon';
import type { ProviderTranslationStatus } from '../../application/result-window/projection';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  FavoriteIcon,
  RetryIcon,
  VolumeIcon,
} from './icons';
import IconActionButton from '../../components/common/IconActionButton';
import { resultWindowAdaptiveTextStyle } from './presentation';
import { useLocalizedText } from '../useLocalizedText';

interface TranslationCardProps {
  providerId: string;
  providerName?: string;
  providerProtocol?: string;
  providerEndpoint?: string;
  status: ProviderTranslationStatus;
  text: string;
  detectedLanguage?: string;
  languageCode?: string;
  bodyHeightPx?: number;
  onRetry?: () => void;
  onFavorite?: () => Promise<void>;
  isFavorite?: boolean;
  copyText: (text: string) => Promise<void>;
  speakText: (text: string, language?: string) => Promise<void>;
}

export default function TranslationCard({
  providerId,
  providerName,
  providerProtocol,
  providerEndpoint,
  status,
  text,
  languageCode,
  bodyHeightPx = 62,
  onRetry,
  onFavorite,
  isFavorite = false,
  copyText,
  speakText,
}: TranslationCardProps) {
  const tr = useLocalizedText();
  const [isExpanded, setIsExpanded] = useState(true);
  const [isFavoritePending, setIsFavoritePending] = useState(false);

  const isPending = status === 'pending';
  const isError = status === 'error';
  const displayText = text.trim();

  useEffect(() => {
    setIsFavoritePending(false);
  }, [providerId, text]);

  return (
    <div className="translation-result-card group/card overflow-hidden rounded-[10px] border border-line bg-surface transition-[border-color,box-shadow] duration-150 hover:border-line-strong hover:shadow-[0_2px_8px_-2px_rgb(var(--shadow-color)/0.10)]">
      <div className="flex min-h-9 items-center justify-between gap-2 py-1.5 pl-3 pr-1.5">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ProviderBrandIcon id={providerId} name={providerName} protocol={providerProtocol} endpoint={providerEndpoint} small />
          <span className="truncate text-[12.5px] font-semibold text-ink">
            {providerName || providerId}
          </span>
          {isPending && (
            <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[5px] bg-accent-soft px-1.5 text-[11px] font-medium text-accent-text">
              <span aria-hidden="true" className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" />
              {tr("翻译中")}
            </span>
          )}
          {isError && (
            <span className="inline-flex h-5 shrink-0 items-center rounded-[5px] bg-danger-soft px-1.5 text-[11px] font-medium text-danger">
              {tr("失败")}
            </span>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          {!isError && (
            <IconActionButton
              title={tr("朗读")}
              className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors duration-150 group-hover/card:text-muted hover:!text-ink hover:bg-raised"
              tooltipPlacement="bottom"
              onClick={(event) => {
                event.stopPropagation();
                void speakText(displayText, languageCode);
              }}
            >
              <VolumeIcon className="h-[15px] w-[15px]" />
            </IconActionButton>
          )}

          {!isError && (
            <IconActionButton
              title={tr("复制")}
              className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors duration-150 group-hover/card:text-muted hover:!text-ink hover:bg-raised"
              tooltipPlacement="bottom"
              onClick={(event) => {
                event.stopPropagation();
                void copyText(displayText);
              }}
            >
              <CopyIcon className="h-[15px] w-[15px]" />
            </IconActionButton>
          )}

          {onFavorite && !isPending && !isError && (
            <IconActionButton
              title={isFavorite ? tr("已收藏") : tr("收藏")}
              aria-pressed={isFavorite}
              disabled={isFavorite || isFavoritePending || !displayText}
              className={`grid h-6 w-6 place-items-center rounded-md transition-colors duration-150 disabled:cursor-not-allowed ${
                isFavorite
                  ? 'text-amber-500'
                  : 'text-faint group-hover/card:text-muted hover:!text-amber-600 hover:bg-amber-50'
              }`}
              tooltipPlacement="bottom"
              onClick={(event) => {
                event.stopPropagation();
                setIsFavoritePending(true);
                void onFavorite()
                  .catch((error) => {
                    console.error('Failed to favorite translation result:', error);
                  })
                  .finally(() => setIsFavoritePending(false));
              }}
            >
              <FavoriteIcon
                className="h-[15px] w-[15px]"
                fill={isFavorite ? 'currentColor' : 'none'}
              />
            </IconActionButton>
          )}

          {onRetry && !isPending && (
            <IconActionButton
              title={tr("重试")}
              className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors duration-150 group-hover/card:text-muted hover:!text-ink hover:bg-raised"
              tooltipPlacement="bottom"
              onClick={(event) => {
                event.stopPropagation();
                onRetry();
              }}
            >
              <RetryIcon className="h-[15px] w-[15px]" />
            </IconActionButton>
          )}

          <IconActionButton
            title={isExpanded ? tr("收起") : tr("展开")}
            className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors duration-150 group-hover/card:text-muted hover:!text-ink hover:bg-raised"
            tooltipPlacement="bottom"
            onClick={(event) => {
              event.stopPropagation();
              setIsExpanded(!isExpanded);
            }}
          >
            {isExpanded ? (
              <ChevronUpIcon className="h-[15px] w-[15px]" />
            ) : (
              <ChevronDownIcon className="h-[15px] w-[15px]" />
            )}
          </IconActionButton>
        </div>
      </div>

      {isExpanded && (
        <div className="bg-surface">
          {isPending ? (
            <div
              className="space-y-2 overflow-hidden px-3 pb-3 pt-1"
              style={{
                height: `${bodyHeightPx}px`,
                maxHeight: `${bodyHeightPx}px`,
              }}
              aria-label={tr("翻译中")}
            >
              <div className="h-2.5 w-11/12 rounded-full bg-raised animate-pulse" />
              <div className="h-2.5 w-3/4 rounded-full bg-raised animate-pulse" />
              <div className="h-2.5 w-1/2 rounded-full bg-raised animate-pulse" />
            </div>
          ) : (
            <p
              className={`translation-result-copy whitespace-pre-wrap break-words px-3 pb-3 pt-1 text-card leading-[1.38] ${
                isError ? 'text-danger' : 'text-ink'
              }`}
              style={resultWindowAdaptiveTextStyle(displayText, 'result')}
            >
              {displayText}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
