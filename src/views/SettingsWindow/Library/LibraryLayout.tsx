import {
  CopyIcon,
  FavoriteIcon,
  OcrIcon,
  ScreenshotIcon,
  SearchIcon,
  TranslationIcon,
  TrashIcon,
  BackIcon,
  ChevronRightIcon,
} from '../../../components/common/InterfaceIcons';
import { ProviderBrandIcon } from '../../../components/common/ProviderBrandIcon';
import { Fragment, useEffect, type ReactNode } from 'react';
import { TRANSLATION_LANGUAGES } from '../../../application/translation/languages';
import { useProviderStore } from '../../../stores/providerStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { useLocalizedText, currentUiText } from '../../useLocalizedText';

export type LibraryFilter<Key extends string> = {
  key: Key;
  label: string;
};

export type LibraryKind = 'translation' | 'ocr' | 'screenshot';

export function LibraryLayout<Key extends string>({
  mode,
  total,
  capacity,
  search,
  searchPlaceholder,
  searchTitle,
  onSearchChange,
  filters,
  activeFilter,
  onFilterChange,
  list,
  detail,
  page,
  pageSize,
  onPageChange,
  footerAction,
}: {
  mode: 'history' | 'favorites';
  total: number;
  /** Shown as "total / capacity" while the list is unfiltered. */
  capacity?: number;
  search: string;
  searchPlaceholder: string;
  searchTitle?: string;
  onSearchChange: (value: string) => void;
  filters: LibraryFilter<Key>[];
  activeFilter: Key;
  onFilterChange: (filter: Key) => void;
  list: ReactNode;
  detail: ReactNode;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  footerAction?: ReactNode;
}) {
  const tr = useLocalizedText();
  const setActiveMainTab = useSettingsStore((state) => state.setActiveMainTab);
  const start = total === 0 ? 0 : page * pageSize + 1;
  const end = Math.min(total, (page + 1) * pageSize);
  const hasPrevious = page > 0;
  const hasNext = end < total;
  const unfiltered = filters[0]?.key === activeFilter && !search;
  const showCapacity = unfiltered && capacity !== undefined && capacity > 0;

  return (
    <div className="library-layout flex h-full min-h-0 min-w-0 flex-1">
      <section className="library-list">
        <header className="library-list-top" data-tauri-drag-region>
          <div className="library-bar">
            <div className="settings-segmented" role="radiogroup" aria-label={tr("资料库范围")}>
              <button type="button" role="radio" aria-checked={mode === 'history'} onClick={() => setActiveMainTab('history')}>{tr("历史记录")}</button>
              <button type="button" role="radio" aria-checked={mode === 'favorites'} onClick={() => setActiveMainTab('favorites')}>{tr("收藏夹")}</button>
            </div>
            <label className="library-search">
              <SearchIcon aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder={searchPlaceholder}
                title={searchTitle}
                aria-label={searchTitle ?? searchPlaceholder}
              />
            </label>
          </div>
          <div className="library-chips" data-tauri-drag-region>
            {filters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                aria-pressed={filter.key === activeFilter}
                onClick={() => onFilterChange(filter.key)}
              >
                {tr(filter.label)}
              </button>
            ))}
          </div>
        </header>

        <div className="library-items">{list}</div>

        <footer className="library-footer">
          <span className="library-capacity">
            <span className="tabular-nums">
              {total.toLocaleString()}{showCapacity ? ` / ${capacity.toLocaleString()}` : ''} {tr("条")}
            </span>
            {showCapacity && (
              <i aria-hidden="true"><span style={{ width: `${Math.min(100, (total / capacity) * 100)}%` }} /></i>
            )}
          </span>
          <span className="flex-1" />
          {footerAction}
          <span className="tabular-nums">{start}–{end}</span>
          <div className="library-pager">
            <button type="button" disabled={!hasPrevious} onClick={() => onPageChange(page - 1)} aria-label={tr("上一页")}>
              <BackIcon />
            </button>
            <button type="button" disabled={!hasNext} onClick={() => onPageChange(page + 1)} aria-label={tr("下一页")}>
              <ChevronRightIcon />
            </button>
          </div>
        </footer>
      </section>

      <section className="library-detail">{detail}</section>
    </div>
  );
}

/** Inserts 今天 / 昨天 / date headings between items from different days. */
export function LibraryDayGroups<Item extends { key: string; timestamp: number }>({
  items,
  children,
}: {
  items: Item[];
  children: (item: Item) => ReactNode;
}) {
  return (
    <>
      {items.map((item, index) => {
        const day = libraryDayLabel(item.timestamp);
        const previous = index > 0 ? libraryDayLabel(items[index - 1].timestamp) : null;
        return (
          <Fragment key={item.key}>
            {day !== previous && <div className="library-day">{day}</div>}
            {children(item)}
          </Fragment>
        );
      })}
    </>
  );
}

export function LibraryListItem({
  active,
  kind,
  time,
  title,
  preview,
  favorite = false,
  onClick,
}: {
  active: boolean;
  kind: LibraryKind;
  time: string;
  title: string;
  preview: string;
  favorite?: boolean;
  onClick: () => void;
}) {
  const tr = useLocalizedText();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className="library-list-item"
    >
      <LibraryKindIcon kind={kind} />
      <span className="library-list-item-text">
        <b>{title}</b>
        <small>{preview}</small>
      </span>
      <span className="library-list-item-meta">
        <time>{time}</time>
        {favorite && <FavoriteIcon className="library-favorite-mark" aria-label={tr("已收藏")} />}
      </span>
    </button>
  );
}

function LibraryKindIcon({ kind }: { kind: LibraryKind }) {
  const Icon = kind === 'translation' ? TranslationIcon : kind === 'ocr' ? OcrIcon : ScreenshotIcon;
  return <span className={`library-kind-icon is-${kind}`}><Icon /></span>;
}

export function LibraryEmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-[320px] place-items-center px-8 text-center text-xs text-faint">
      {children}
    </div>
  );
}

const KIND_LABEL: Record<LibraryKind, string> = { translation: '翻译', ocr: 'OCR', screenshot: '截图' };

export function DetailHeader({
  kind,
  title,
  time,
  actions,
}: {
  kind: LibraryKind;
  title: string;
  time: number;
  actions: ReactNode;
}) {
  const Icon = kind === 'translation' ? TranslationIcon : kind === 'ocr' ? OcrIcon : ScreenshotIcon;
  return (
    <header className="library-detail-header" data-tauri-drag-region>
      <div className="library-detail-meta">
        <span className={`library-kind-tag is-${kind}`}><Icon />{currentUiText(KIND_LABEL[kind])}</span>
        <b className="truncate">{title}</b>
        <span>{libraryDayLabel(time)} {libraryTime(time)}</span>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">{actions}</div>
    </header>
  );
}

export function DetailBody({ children }: { children: ReactNode }) {
  return <div className="library-detail-body">{children}</div>;
}

export function DetailSection({
  label,
  meta,
  actions,
  children,
}: {
  label: string;
  meta?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="library-detail-section">
      <div className="library-detail-label">
        <span>{label}</span>
        {meta && <span className="library-detail-label-meta">{meta}</span>}
        <span className="flex-1" />
        {actions}
      </div>
      {children}
    </section>
  );
}

/** One provider's translation; the text aligns with the provider logo. */
export function DetailResult({
  providerId,
  actions,
  children,
}: {
  providerId: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  const provider = useProviderStore((state) => state.translationProviders.find((item) => item.id === providerId));
  return (
    <div className="library-detail-result">
      <div className="library-detail-result-header">
        <ProviderBrandIcon id={providerId} name={provider?.name} protocol={provider?.protocol} endpoint={provider?.endpoint} small />
        <b>{provider?.isBuiltin ? currentUiText(provider.name) : provider?.name ?? providerId}</b>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function DetailText({ children, mono = false }: { children: ReactNode; mono?: boolean }) {
  return <p className={`library-detail-text${mono ? ' is-mono' : ''}`}>{children}</p>;
}

export function DetailIconButton({
  title,
  onClick,
  icon,
  tone = 'default',
  disabled = false,
}: {
  title: string;
  onClick: () => void;
  icon: 'copy' | 'favorite' | 'trash';
  tone?: 'default' | 'danger' | 'favorite';
  disabled?: boolean;
}) {
  const Icon = icon === 'copy' ? CopyIcon : icon === 'favorite' ? FavoriteIcon : TrashIcon;
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`library-icon-button is-${tone}`}
    >
      <Icon />
    </button>
  );
}

export function SmallActionButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="library-small-button">
      {children}
    </button>
  );
}

/** Loads provider names and branding used by list previews and detail rows. */
export function useLibraryProviders() {
  const loadTranslation = useProviderStore((state) => state.loadTranslationProviders);
  const loadOcr = useProviderStore((state) => state.loadOcrProviders);
  const translationProviders = useProviderStore((state) => state.translationProviders);
  const ocrProviders = useProviderStore((state) => state.ocrProviders);
  useEffect(() => {
    void loadTranslation().catch(() => {});
    void loadOcr().catch(() => {});
  }, [loadOcr, loadTranslation]);
  return {
    translationName: (id: string) => {
      const provider = translationProviders.find(item => item.id === id);
      return provider?.isBuiltin ? currentUiText(provider.name) : provider?.name ?? id;
    },
    ocrName: (id: string) => {
      const provider = ocrProviders.find(item => item.id === id);
      return provider?.isBuiltin ? currentUiText(provider.name) : provider?.name ?? id;
    },
  };
}

export function languageName(code: string | null | undefined) {
  if (!code) return currentUiText("自动识别");
  const language = TRANSLATION_LANGUAGES.find((entry) => entry.code === code);
  return language ? currentUiText(language.chineseName) : code;
}

export function lineCount(text: string) {
  return text.split(/\r?\n/).filter((line) => line.trim()).length;
}

export function libraryTime(timestamp: number) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function libraryDayLabel(timestamp: number, now = new Date()) {
  const date = new Date(timestamp);
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return currentUiText("今天");
  if (days === 1) return currentUiText("昨天");
  const monthDay = currentUiText("{0}月{1}日", date.getMonth() + 1, date.getDate());
  return date.getFullYear() === now.getFullYear() ? monthDay : currentUiText("{0}年{1}", date.getFullYear(), monthDay);
}
