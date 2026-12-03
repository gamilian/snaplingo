import { CheckIcon } from '../../../components/common/InterfaceIcons';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useSettingsConfigStore } from '../../../stores/settingsConfigStore';
import { useHistoryStore } from '../../../stores/historyStore';
import {
  LibraryIcon,
  OverviewIcon,
  OcrIcon,
  ScreenshotIcon,
  ServicesIcon,
  SettingsIcon,
  TranslationIcon,
} from '../Icons';
import type { MainTab } from '../navigationModel';
import type { SettingsRuntime } from '../../../application/settings/runtime';
import { uiText } from '../uiText';
import { useLocalizedText } from '../../useLocalizedText';

interface MainNavProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  library?: SettingsRuntime['library'];
}

interface NavItem {
  key: MainTab;
  label: string;
  icon: ReactNode;
  count?: number | null;
}

export function MainNav({ activeTab, onTabChange, library }: MainNavProps) {
  const tr = useLocalizedText();
  const language = useSettingsConfigStore((state) => state.general?.language);
  const t = (key: Parameters<typeof uiText>[1]) => uiText(language, key);
  const [historyUsed, setHistoryUsed] = useState<number | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const [indicatorPosition, setIndicatorPosition] = useState<number | null>(null);
  const historyRevision = useHistoryStore((state) => state.revision);
  const settingsItems: NavItem[] = [
    { key: 'overview', label: tr("概览与快捷键"), icon: <OverviewIcon /> },
    { key: 'screenshot', label: tr("截图"), icon: <ScreenshotIcon /> },
    { key: 'translation', label: tr("翻译"), icon: <TranslationIcon /> },
    { key: 'ocr', label: 'OCR', icon: <OcrIcon /> },
    { key: 'services', label: tr("服务"), icon: <ServicesIcon /> },
    { key: 'general', label: tr("通用设置"), icon: <SettingsIcon /> },
  ];
  const libraryItems: NavItem[] = [
    { key: 'history', label: tr("资料库"), icon: <LibraryIcon />, count: historyUsed },
  ];

  useLayoutEffect(() => {
    const nav = navRef.current;
    const activeItem = nav?.querySelector<HTMLButtonElement>('[aria-current="page"]');
    if (nav && activeItem) {
      setIndicatorPosition(
        activeItem.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop,
      );
    }
  }, [activeTab]);

  useEffect(() => {
    if (!library) return;
    let cancelled = false;
    void library
      .queryHistory({ filter: 'all', search: '', page: 0, pageSize: 1 })
      .then(
        (page) => {
          if (!cancelled) setHistoryUsed(page.total);
        },
        () => {
          if (!cancelled) setHistoryUsed(null);
        },
      );
    return () => {
      cancelled = true;
    };
  }, [historyRevision, library]);

  return (
    <aside className="settings-main-nav flex shrink-0 flex-col border-r border-line" data-tauri-drag-region>
      <div className="settings-brand flex items-center" data-tauri-drag-region="deep">
        <img src="/favicon.svg" alt="" className="settings-brand-icon" draggable={false} />
        <span className="settings-brand-name truncate text-ink">SnapLingo</span>
      </div>

      <nav ref={navRef} aria-label={tr("主导航")} className="settings-main-links min-h-0 flex-1 overflow-y-auto">
        {indicatorPosition !== null && (
          <span
            aria-hidden="true"
            className="settings-nav-active-indicator"
            data-active-tab={activeTab}
            data-ready="true"
            style={{ transform: `translateY(${indicatorPosition}px)` }}
          />
        )}
        <NavGroup items={settingsItems} activeTab={activeTab} onTabChange={onTabChange} />
        <div className="settings-nav-divider" aria-hidden="true" />
        <NavGroup items={libraryItems} activeTab={activeTab} onTabChange={onTabChange} />
      </nav>

      <div className="settings-save-status">
        <CheckIcon aria-hidden="true" />
        <span className="settings-nav-label">{t('autoSave')}</span>
      </div>
    </aside>
  );
}

function NavGroup({
  items,
  activeTab,
  onTabChange,
}: {
  items: NavItem[];
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
}) {
  return (
    <div className="settings-nav-items">
      {items.map((item) => {
        const active = activeTab === item.key || (item.key === 'history' && activeTab === 'favorites');
        return (
          <button
            key={item.key}
            type="button"
            aria-current={active ? 'page' : undefined}
            title={item.label}
            onClick={() => onTabChange(item.key)}
            className="settings-nav-item flex w-full items-center text-left"
          >
            <span className="settings-nav-icon shrink-0">{item.icon}</span>
            <span className="settings-nav-label truncate">{item.label}</span>
            {item.count != null && (
              <span className="settings-nav-count" aria-hidden="true">
                {item.count.toLocaleString()}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
