import { Fragment, useEffect, useRef, type ReactNode } from 'react';

export interface SettingsScrollSection {
  id: string;
  label: string;
  description?: string;
  content: ReactNode;
  action?: ReactNode;
}

export function SettingsScrollPage({
  title,
  sections,
  requestedSectionId,
  onRequestedSectionHandled,
  intro,
  actions,
  contentOnly = false,
  compact = false,
}: {
  title: string;
  sections: SettingsScrollSection[];
  requestedSectionId?: string | null;
  onRequestedSectionHandled?: () => void;
  intro?: ReactNode;
  actions?: ReactNode;
  contentOnly?: boolean;
  /** Tighter spacing between sections, for pages made of dense lists. */
  compact?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!requestedSectionId) return;
    const section = sectionRefs.current[requestedSectionId];
    const scrollArea = scrollRef.current;
    if (!section || !scrollArea) return;
    // offsetTop is local to the positioned scroll area, independent of UI scale.
    const padding = parseFloat(getComputedStyle(scrollArea).scrollPaddingTop) || 0;
    scrollArea.scrollTo({ top: Math.max(0, section.offsetTop - padding), behavior: 'smooth' });
    onRequestedSectionHandled?.();
  }, [onRequestedSectionHandled, requestedSectionId]);

  const content = (
    <div className="settings-card-stack">
      {sections.map((section) => (
        <section
          key={section.id}
          ref={(node) => { sectionRefs.current[section.id] = node; }}
          className="settings-section overflow-visible"
          data-settings-section={section.id}
        >
          <header className="settings-card-heading">
            <div className="min-w-0">
              <h2>{section.label}</h2>
              {section.description && <p>{section.description}</p>}
            </div>
            {section.action}
          </header>
          <div className="settings-card">{section.content}</div>
        </section>
      ))}
    </div>
  );

  if (contentOnly) return <>{sections.map((section) => <Fragment key={section.id}>{section.content}</Fragment>)}</>;

  return (
    <div className="settings-scroll-layout" data-compact={compact || undefined}>
      <header className="settings-page-header" data-tauri-drag-region>
        <div className="settings-header-text min-w-0" data-tauri-drag-region="false">
          <h1>{title}</h1>
        </div>
        {actions && <div className="settings-page-actions">{actions}</div>}
      </header>
      <div ref={scrollRef} className="settings-scroll-area relative">
        <main className="settings-page">
          {intro}
          {content}
        </main>
      </div>
    </div>
  );
}
