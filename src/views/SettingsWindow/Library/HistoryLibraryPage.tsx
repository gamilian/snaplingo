import { useEffect, useMemo, useState } from 'react';
import { ocrFavoriteKey, translationFavoriteKey } from '../../../application/favorites/identity';
import type {
  HistoryLibraryItem,
  LibraryHistoryFilter,
} from '../../../application/settings/library';
import { useFavoritesStore } from '../../../stores/favoritesStore';
import { useHistoryStore } from '../../../stores/historyStore';
import { useSettingsConfigStore } from '../../../stores/settingsConfigStore';
import { useSettingsRuntime } from '../runtimeContext';
import {
  DetailBody,
  DetailHeader,
  DetailIconButton,
  DetailResult,
  DetailSection,
  DetailText,
  LibraryDayGroups,
  LibraryEmptyState,
  LibraryLayout,
  LibraryListItem,
  SmallActionButton,
  languageName,
  libraryTime,
  lineCount,
  useLibraryProviders,
  type LibraryFilter,
} from './LibraryLayout';
import { useLocalizedText, currentUiText } from '../../useLocalizedText';

const PAGE_SIZE = 20;

const filters: LibraryFilter<LibraryHistoryFilter>[] = [
  { key: 'all', label: '全部' },
  { key: 'translation', label: '翻译' },
  { key: 'ocr', label: 'OCR' },
];

export function HistoryLibraryPage() {
  const tr = useLocalizedText();
  const runtime = useSettingsRuntime();
  const revision = useHistoryStore((state) => state.revision);
  const favoriteRevision = useFavoritesStore((state) => state.revision);
  const [favoriteKeys, setFavoriteKeys] = useState<ReadonlySet<string>>(new Set());
  const addTranslationFavorite = useFavoritesStore((state) => state.addTranslation);
  const addOcrFavorite = useFavoritesStore((state) => state.addOcr);
  const [filter, setFilter] = useState<LibraryHistoryFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<HistoryLibraryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const capacity = useSettingsConfigStore((state) => state.history?.maximumRecords);
  const providers = useLibraryProviders();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void runtime.library
      .queryHistory({ filter, search, page, pageSize: PAGE_SIZE })
      .then((result) => {
        if (cancelled) return;
        setItems(result.items);
        setFavoriteKeys(result.favoriteKeys);
        setTotal(result.total);
        setSelectedKey((current) =>
          result.items.some((item) => item.key === current)
            ? current
            : result.items[0]?.key ?? null,
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [favoriteRevision, filter, page, refresh, revision, runtime, search]);

  const selected = useMemo(
    () => items.find((item) => item.key === selectedKey) ?? null,
    [items, selectedKey],
  );

  const deleteSelected = async () => {
    if (!selected) return;
    await runtime.library.deleteHistory(selected);
    setRefresh((value) => value + 1);
  };

  const clearVisibleKind = async () => {
    const label =
      filter === 'all' ? tr("全部") : filter === 'translation' ? tr("翻译") : 'OCR';
    if (!confirm(tr("确定要清空{0}历史记录吗？独立收藏不会被删除。", label))) return;
    await runtime.library.clearHistory(filter);
    setRefresh((value) => value + 1);
  };

  return (
    <LibraryLayout
      mode="history"
      total={total}
      capacity={capacity}
      search={search}
      searchPlaceholder={tr("搜索记录")}
      searchTitle={tr("搜索原文或识别文本")}
      onSearchChange={(value) => {
        setSearch(value);
        setPage(0);
      }}
      filters={filters}
      activeFilter={filter}
      onFilterChange={(value) => {
        setFilter(value);
        setPage(0);
      }}
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={setPage}
      footerAction={
        total > 0 ? (
          <button
            type="button"
            onClick={() => void clearVisibleKind()}
            className="library-footer-action"
            title={tr("清空当前分类的历史记录")}
          >
            {tr("清空…")}
          </button>
        ) : null
      }
      list={
        loading && items.length === 0 ? (
          <LibraryEmptyState>{tr("正在加载历史记录…")}</LibraryEmptyState>
        ) : items.length === 0 ? (
          <LibraryEmptyState>
            {search ? tr("没有匹配的历史记录") : tr("暂无历史记录")}
          </LibraryEmptyState>
        ) : (
          <LibraryDayGroups items={items}>
            {(item) => (
              <LibraryListItem
                active={item.key === selectedKey}
                kind={item.kind}
                time={libraryTime(item.timestamp)}
                title={historyTitle(item)}
                preview={historyPreview(item, providers.ocrName)}
                favorite={isHistoryFavorite(item, favoriteKeys)}
                onClick={() => setSelectedKey(item.key)}
              />
            )}
          </LibraryDayGroups>
        )
      }
      detail={
        selected ? (
          selected.kind === 'translation' ? (
            <TranslationHistoryDetail
              item={selected}
              favoriteKeys={favoriteKeys}
              onCopy={(text) => void runtime.clipboard.copyText(text)}
              onDelete={() => void deleteSelected()}
              onFavorite={(input) =>
                void addTranslationFavorite(input).catch(showFavoriteError)
              }
            />
          ) : (
            <OcrHistoryDetail
              item={selected}
              providerName={providers.ocrName(selected.entry.providerUsed)}
              isFavorite={favoriteKeys.has(
                ocrFavoriteKey({
                  recognizedText: selected.entry.recognizedText,
                  language: selected.entry.language,
                  providerUsed: selected.entry.providerUsed,
                }),
              )}
              onCopy={() =>
                void runtime.clipboard.copyText(selected.entry.recognizedText)
              }
              onRerun={() =>
                void runtime.library.rerunHistoryOcrAndCopy(selected.entry.id)
              }
              onDelete={() => void deleteSelected()}
              onFavorite={() =>
                void addOcrFavorite({
                  sourceHistoryId: selected.entry.id,
                  recognizedText: selected.entry.recognizedText,
                  language: selected.entry.language,
                  providerUsed: selected.entry.providerUsed,
                  confidence: selected.entry.confidence,
                }).catch(showFavoriteError)
              }
            />
          )
        ) : (
          <LibraryEmptyState>{tr("选择一条记录查看详情")}</LibraryEmptyState>
        )
      }
    />
  );
}

function showFavoriteError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  window.alert(currentUiText("收藏失败：{0}", message));
}

function TranslationHistoryDetail({
  item,
  favoriteKeys,
  onCopy,
  onDelete,
  onFavorite,
}: {
  item: Extract<HistoryLibraryItem, { kind: 'translation' }>;
  favoriteKeys: ReadonlySet<string>;
  onCopy: (text: string) => void;
  onDelete: () => void;
  onFavorite: (input: {
    sourceHistoryId: number;
    sourceText: string;
    sourceLang: string;
    targetLang: string;
    providerId: string;
    translatedText: string;
    detectedLanguage: string | null;
    confidence: number | null;
  }) => void;
}) {
  const tr = useLocalizedText();
  const entry = item.entry;
  return (
    <>
      <DetailHeader
        kind="translation"
        title={`${languageName(entry.sourceLang)} → ${languageName(entry.targetLang)}`}
        time={item.timestamp}
        actions={<DetailIconButton title={tr("删除")} icon="trash" tone="danger" onClick={onDelete} />}
      />
      <DetailBody>
        <DetailSection
          label={tr("原文")}
          meta={tr("{0} 字符", entry.sourceText.length)}
          actions={<DetailIconButton title={tr("复制原文")} icon="copy" onClick={() => onCopy(entry.sourceText)} />}
        >
          <DetailText>{entry.sourceText}</DetailText>
        </DetailSection>
        <DetailSection label={tr("译文 · {0} 个服务", entry.results.length)}>
          {entry.results.map((result) => {
            const input = {
              sourceHistoryId: entry.id,
              sourceText: entry.sourceText,
              sourceLang: entry.sourceLang,
              targetLang: entry.targetLang,
              providerId: result.providerId,
              translatedText: result.translatedText,
              detectedLanguage: result.detectedLanguage,
              confidence: result.confidence,
            };
            const favorite = favoriteKeys.has(translationFavoriteKey(input));
            return (
              <DetailResult
                key={result.providerId}
                providerId={result.providerId}
                actions={
                  <>
                    <DetailIconButton title={tr("复制")} icon="copy" onClick={() => onCopy(result.translatedText)} />
                    <DetailIconButton
                      title={favorite ? tr("已收藏") : tr("收藏")}
                      icon="favorite"
                      tone={favorite ? 'favorite' : 'default'}
                      disabled={favorite}
                      onClick={() => onFavorite(input)}
                    />
                  </>
                }
              >
                <DetailText>{result.translatedText}</DetailText>
              </DetailResult>
            );
          })}
        </DetailSection>
      </DetailBody>
    </>
  );
}

function OcrHistoryDetail({
  item,
  providerName,
  isFavorite,
  onCopy,
  onRerun,
  onDelete,
  onFavorite,
}: {
  item: Extract<HistoryLibraryItem, { kind: 'ocr' }>;
  providerName: string;
  isFavorite: boolean;
  onCopy: () => void;
  onRerun: () => void;
  onDelete: () => void;
  onFavorite: () => void;
}) {
  const tr = useLocalizedText();
  const entry = item.entry;
  return (
    <>
      <DetailHeader
        kind="ocr"
        title={`${providerName} · ${languageName(entry.language)}`}
        time={item.timestamp}
        actions={
          <>
            <DetailIconButton
              title={isFavorite ? tr("已收藏") : tr("收藏")}
              icon="favorite"
              tone={isFavorite ? 'favorite' : 'default'}
              disabled={isFavorite}
              onClick={onFavorite}
            />
            <DetailIconButton title={tr("删除")} icon="trash" tone="danger" onClick={onDelete} />
          </>
        }
      />
      <DetailBody>
        {entry.thumbnailDataUrl && (
          <DetailSection label={tr("原图")}>
            <img
              src={entry.thumbnailDataUrl}
              alt={tr("OCR 原图")}
              className="library-detail-image"
            />
          </DetailSection>
        )}
        <DetailSection
          label={tr("识别文本")}
          meta={
            entry.confidence === null
              ? tr("{0} 字符", entry.recognizedText.length)
              : tr("置信度 {0}%", Math.round(entry.confidence * 100))
          }
          actions={
            <>
              <SmallActionButton onClick={onRerun}>{tr("重新识别并复制")}</SmallActionButton>
              <DetailIconButton title={tr("复制")} icon="copy" onClick={onCopy} />
            </>
          }
        >
          <DetailText mono>{entry.recognizedText}</DetailText>
        </DetailSection>
      </DetailBody>
    </>
  );
}

function historyTitle(item: HistoryLibraryItem) {
  return firstMeaningfulLine(
    item.kind === 'translation'
      ? item.entry.sourceText
      : item.entry.recognizedText,
  );
}

function historyPreview(item: HistoryLibraryItem, ocrName: (id: string) => string) {
  if (item.kind === 'translation') {
    const first = item.entry.results.find((result) => result.translatedText.trim());
    return first
      ? firstMeaningfulLine(first.translatedText)
      : currentUiText("{0} 个服务 · {1} → {2}", item.entry.results.length, languageName(item.entry.sourceLang), languageName(item.entry.targetLang));
  }
  return currentUiText("{0} · {1} · {2} 行", ocrName(item.entry.providerUsed), languageName(item.entry.language), lineCount(item.entry.recognizedText));
}

function isHistoryFavorite(item: HistoryLibraryItem, favoriteKeys: ReadonlySet<string>) {
  if (item.kind === 'ocr') {
    return favoriteKeys.has(ocrFavoriteKey({
      recognizedText: item.entry.recognizedText,
      language: item.entry.language,
      providerUsed: item.entry.providerUsed,
    }));
  }
  const entry = item.entry;
  return entry.results.some((result) => favoriteKeys.has(translationFavoriteKey({
    sourceText: entry.sourceText,
    sourceLang: entry.sourceLang,
    targetLang: entry.targetLang,
    providerId: result.providerId,
    translatedText: result.translatedText,
  })));
}

function firstMeaningfulLine(value: string) {
  return value.split(/\r?\n/).find((line) => line.trim())?.trim() || currentUiText("空白记录");
}
