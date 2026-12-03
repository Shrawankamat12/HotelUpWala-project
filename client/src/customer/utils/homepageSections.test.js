import { describe, expect, it } from 'vitest';
import { getHomepageSectionLayout } from './homepageSections.js';

describe('getHomepageSectionLayout', () => {
  it('applies saved visibility and order while retaining unconfigured sections', () => {
    const layout = getHomepageSectionLayout([
      { key: 'offers', order: 0, visible: false },
      { key: 'destinations', order: 1, visible: true },
    ]);

    expect(layout.find((section) => section.key === 'offers')).toMatchObject({ visible: false, order: 0 });
    expect(layout.find((section) => section.key === 'destinations')).toMatchObject({ visible: true, order: 1 });
    expect(layout.findIndex((section) => section.key === 'offers')).toBeLessThan(layout.findIndex((section) => section.key === 'destinations'));
    expect(layout).toHaveLength(8);
  });

  it('ignores unknown keys and defaults all sections to visible', () => {
    const layout = getHomepageSectionLayout([{ key: 'retired-section', visible: false }]);
    expect(layout.every((section) => section.visible)).toBe(true);
  });
});
