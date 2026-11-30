import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ClearTextIcon,
  FavoriteIcon,
  PinIcon,
  RetryIcon,
  SwapIcon,
} from './icons';

describe('result window icons', () => {
  it('renders the approved A-30 retry icon', () => {
    const markup = renderToStaticMarkup(<RetryIcon />);

    expect(markup).toContain('M19.5 10.5A7.8 7.8 0 1 0 18.8 16');
    expect(markup).toContain('M19.8 5.2v5.3h-5.3');
  });

  it('renders the approved A-31 clear-text icon', () => {
    const markup = renderToStaticMarkup(<ClearTextIcon />);

    expect(markup).toContain('M4 5h16M4 10h10M4 15h5m5-1 6 6m-6 0 6-6');
  });

  it('renders the approved A-24 pin icon', () => {
    const markup = renderToStaticMarkup(<PinIcon />);

    expect(markup).toContain('m14 3 7 7m-6-6-5 5-3-1-3 3 9 9 3-3-1-3 5-5M8.5 15.5 3 21');
  });

  it('renders the approved A-33 language swap icon', () => {
    const markup = renderToStaticMarkup(<SwapIcon />);

    expect(markup).toContain('M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4');
  });

  it('renders a recognizable favorite star', () => {
    const markup = renderToStaticMarkup(<FavoriteIcon />);

    expect(markup).toContain('m12 3.6 2.55 5.2 5.75.83-4.15 4.05.98 5.72L12 16.7');
  });
});
