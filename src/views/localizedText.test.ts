import { describe, expect, it } from 'vitest';
import { translatorFor } from './localizedText';

describe('interface translations', () => {
  it('translates interface messages while preserving interpolated user data', () => {
    const translate = translatorFor('en');
    expect(translate('服务')).toBe('Services');
    expect(translate('使用 {0}', '服务')).toBe('Use 服务');
    expect(translate('使用 {0}', '{0}')).toBe('Use {0}');
    expect(translate('使用 ${provider.name}')).toBe('使用 ${provider.name}');
    expect(translate('已识别 ${text.length} 个字符')).toBe('已识别 ${text.length} 个字符');
  });

  it('renders Chinese by default and preserves unknown brands', () => {
    expect(translatorFor()('使用 {0}', 'SnapLingo')).toBe('使用 SnapLingo');
    expect(translatorFor('en')('SnapLingo')).toBe('SnapLingo');
  });
});
