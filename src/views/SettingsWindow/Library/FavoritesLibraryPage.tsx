import { useEffect, useMemo, useState } from 'react';
import type {
  FavoriteLibraryItem,
  LibraryFavoritesFilter,
} from '../../../application/settings/library';
import { useFavoritesStore } from '../../../stores/favoritesStore';
import { useScreenshotFavoritesStore } from '../../../stores/screenshotFavoritesStore';
import { useSettingsConfigStore } from '../../../stores/settingsConfigStore';
import { FavoriteMetadataEditor } from '../FavoriteMetadataEditor';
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

const filters: LibraryFilter<LibraryFavoritesFilter>[] = [
  { key: 'all', label: '全部' },
  { key: 'translation', label: '翻译' },
  { key: 'ocr', label: 'OCR' },
  { key: 'screenshot', label: '截图' },
];

export function FavoritesLibraryPage() {
  const tr = useLocalizedText();
  const runtime = useSettingsRuntime();
  const favoriteRevision = useFavoritesStore((state) => state.revision);
  const screenshotRevision = useScreenshotFavoritesStore(
    (state) => state.revision,
  );
  const [filter, setFilter] = useState<LibraryFavoritesFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<FavoriteLibraryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const capacity = useSettingsConfigStore((state) => state.history?.maximumFavorites);
  const providers = useLibraryProviders();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void runtime.library
      .queryFavorites({ filter, search, page, pageSize: PAGE_SIZE })
      .then((result) => {
        if (cancelled) return;
        setItems(result.items);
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
  }, [favoriteRevision, filter, page, refresh, runtime, screenshotRevision, search]);

  const selected = useMemo(
    () => items.find((item) => item.key === selectedKey) ?? null,
    [items, selectedKey],
  );

  const deleteSelected = async () => {
    if (!selected) return;
    await runtime.library.deleteFavorite(selected);
    setRefresh((value) => value + 1);
  };

  return (
    <LibraryLayout
      mode="favorites"
      total={total}
      capacity={capacity}
      search={search}
      searchPlaceholder={tr("搜索收藏")}
      searchTitle={tr("搜索收藏的内容、备注或标签")}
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
      list={
        loading && items.length === 0 ? (
          <LibraryEmptyState>{tr("正在加载收藏夹…")}</LibraryEmptyState>
        ) : items.length === 0 ? (
          <LibraryEmptyState>
            {search ? tr("没有匹配的收藏") : tr("暂无收藏内容")}
          </LibraryEmptyState>
        ) : (
          <LibraryDayGroups items={items}>
            {(item) => (
              <LibraryListItem
                active={item.key === selectedKey}
                kind={item.kind}
                time={libraryTime(item.timestamp)}
                title={favoriteTitle(item)}
                preview={favoritePreview(item, providers)}
                onClick={() => setSelectedKey(item.key)}
              />
            )}
          </LibraryDayGroups>
        )
      }
      detail={
        selected ? (
          <FavoriteDetail
            item={selected}
            ocrName={providers.ocrName}
            onDelete={() => void deleteSelected()}
            onCopy={(text) => void runtime.clipboard.copyText(text)}
            onRerunOcr={(id) =>
              void runtime.library.rerunFavoriteOcrAndCopy(id)
            }
            onCopyScreenshot={(id) =>
              void runtime.screenshotFavorites.copy(id)
            }
            onRevealScreenshot={(id) =>
              void runtime.screenshotFavorites.reveal(id)
            }
            onUpdateMetadata={async (note, tags) => {
              await runtime.library.updateFavoriteMetadata(selected, note, tags);
              setRefresh((value) => value + 1);
            }}
          />
        ) : (
          <LibraryEmptyState>{tr("选择一条收藏查看详情")}</LibraryEmptyState>
        )
      }
    />
  );
}

function FavoriteDetail({
  item,
  ocrName,
  onDelete,
  onCopy,
  onRerunOcr,
  onCopyScreenshot,
  onRevealScreenshot,
  onUpdateMetadata,
}: {
  item: FavoriteLibraryItem;
  ocrName: (id: string) => string;
  onDelete: () => void;
  onCopy: (text: string) => void;
  onRerunOcr: (id: number) => void;
  onCopyScreenshot: (id: number) => void;
  onRevealScreenshot: (id: number) => void;
  onUpdateMetadata: (note: string | null, tags: string[]) => Promise<void>;
}) {
  const tr = useLocalizedText();
  const actions = (
    <>
      <DetailIconButton title={tr("取消收藏")} icon="favorite" tone="favorite" onClick={onDelete} />
      <DetailIconButton title={tr("删除")} icon="trash" tone="danger" onClick={onDelete} />
    </>
  );
  const metadata = (
    <DetailSection label={tr("收藏信息")}>
      <FavoriteMetadataEditor
        note={item.entry.note ?? undefined}
        tags={item.entry.tags}
        onSaveNote={(note) =>
          onUpdateMetadata(note.trim() ? note : null, item.entry.tags)
        }
        onSaveTags={(tags) => onUpdateMetadata(item.entry.note, tags)}
      />
    </DetailSection>
  );

  if (item.kind === 'screenshot') {
    return (
      <>
        <DetailHeader
          kind="screenshot"
          title={`${item.entry.width} × ${item.entry.height}`}
          time={item.timestamp}
          actions={actions}
        />
        <DetailBody>
          <DetailSection
            label={tr("截图预览")}
            actions={
              <>
                <SmallActionButton onClick={() => onCopyScreenshot(item.entry.id)}>{tr("复制图片")}</SmallActionButton>
                <SmallActionButton onClick={() => onRevealScreenshot(item.entry.id)}>{tr("显示文件")}</SmallActionButton>
              </>
            }
          >
            <img
              src={item.entry.thumbnailDataUrl}
              alt={tr("收藏截图")}
              className="library-detail-image is-large"
            />
          </DetailSection>
          {metadata}
        </DetailBody>
      </>
    );
  }

  if (item.entry.content.contentKind === 'translation') {
    const snapshot = item.entry.content.snapshot;
    return (
      <>
        <DetailHeader
          kind="translation"
          title={`${languageName(snapshot.sourceLang)} → ${languageName(snapshot.targetLang)}`}
          time={item.timestamp}
          actions={actions}
        />
        <DetailBody>
          <DetailSection
            label={tr("原文")}
            meta={tr("{0} 字符", snapshot.sourceText.length)}
            actions={<DetailIconButton title={tr("复制原文")} icon="copy" onClick={() => onCopy(snapshot.sourceText)} />}
          >
            <DetailText>{snapshot.sourceText}</DetailText>
          </DetailSection>
          <DetailSection label={tr("译文")}>
            <DetailResult
              providerId={snapshot.result.provider_id}
              actions={<DetailIconButton title={tr("复制")} icon="copy" onClick={() => onCopy(snapshot.result.translated_text)} />}
            >
              <DetailText>{snapshot.result.translated_text}</DetailText>
            </DetailResult>
          </DetailSection>
          {metadata}
        </DetailBody>
      </>
    );
  }

  const snapshot = item.entry.content.snapshot;
  return (
    <>
      <DetailHeader
        kind="ocr"
        title={`${ocrName(snapshot.providerUsed)} · ${languageName(snapshot.language)}`}
        time={item.timestamp}
        actions={actions}
      />
      <DetailBody>
        {item.entry.thumbnailDataUrl && (
          <DetailSection label={tr("原图")}>
            <img
              src={item.entry.thumbnailDataUrl}
              alt={tr("OCR 收藏原图")}
              className="library-detail-image"
            />
          </DetailSection>
        )}
        <DetailSection
          label={tr("识别文本")}
          actions={
            <>
              {snapshot.sourceAssetPath && (
                <SmallActionButton onClick={() => onRerunOcr(item.entry.id)}>{tr("重新识别并复制")}</SmallActionButton>
              )}
              <DetailIconButton title={tr("复制")} icon="copy" onClick={() => onCopy(snapshot.recognizedText)} />
            </>
          }
        >
          <DetailText mono>{snapshot.recognizedText}</DetailText>
        </DetailSection>
        {metadata}
      </DetailBody>
    </>
  );
}

function favoriteTitle(item: FavoriteLibraryItem) {
  if (item.kind === 'screenshot') {
    return item.entry.note?.trim() || currentUiText("截图 {0} × {1}", item.entry.width, item.entry.height);
  }
  if (item.entry.content.contentKind === 'translation') {
    return firstMeaningfulLine(item.entry.content.snapshot.sourceText);
  }
  return firstMeaningfulLine(item.entry.content.snapshot.recognizedText);
}

function favoritePreview(
  item: FavoriteLibraryItem,
  providers: { translationName: (id: string) => string; ocrName: (id: string) => string },
) {
  if (item.kind === 'screenshot') {
    return item.entry.tags.length > 0
      ? item.entry.tags.join(' · ')
      : `${item.entry.width} × ${item.entry.height}`;
  }
  if (item.entry.content.contentKind === 'translation') {
    const snapshot = item.entry.content.snapshot;
    return snapshot.result.translated_text.trim()
      ? firstMeaningfulLine(snapshot.result.translated_text)
      : `${providers.translationName(snapshot.result.provider_id)} · ${languageName(snapshot.sourceLang)} → ${languageName(snapshot.targetLang)}`;
  }
  const snapshot = item.entry.content.snapshot;
  return currentUiText("{0} · {1} · {2} 行", providers.ocrName(snapshot.providerUsed), languageName(snapshot.language), lineCount(snapshot.recognizedText));
}

function firstMeaningfulLine(value: string) {
  return (
    value
      .split(/\r?\n/)
      .find((line) => line.trim())
      ?.trim() || currentUiText("空白收藏")
  );
}
