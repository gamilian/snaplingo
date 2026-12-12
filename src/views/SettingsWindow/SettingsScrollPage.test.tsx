// @vitest-environment happy-dom

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SettingsScrollPage } from './SettingsScrollPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('SettingsScrollPage navigation requests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('scrolls only the content area to a requested section and consumes the request', async () => {
    const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    const scrollTo = vi.spyOn(HTMLElement.prototype, 'scrollTo');
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.settingsSection === 'about' ? 480 : 0;
    });
    const onHandled = vi.fn();
    const container = document.createElement('div');
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SettingsScrollPage
          title="通用"
          requestedSectionId="about"
          onRequestedSectionHandled={onHandled}
          sections={[
            {
              id: 'interface',
              label: '界面',
              description: '界面设置',
              content: <div />,
            },
            {
              id: 'about',
              label: '关于',
              description: '版本信息',
              content: <div />,
            },
          ]}
        />,
      );
    });

    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({
      top: 480,
      behavior: 'smooth',
    });
    expect(scrollTo.mock.instances[0]).toBe(container.querySelector('.settings-scroll-area'));
    expect(onHandled).toHaveBeenCalledOnce();
    expect(container.querySelector('nav')).toBeNull();
    expect(container.querySelectorAll('[data-settings-section]')).toHaveLength(2);
    const sectionCard = container.querySelector('main > div > section');
    expect(sectionCard?.className).toContain('overflow-visible');
    expect(sectionCard?.className).not.toContain('overflow-hidden');
    act(() => root.unmount());
  });
});
