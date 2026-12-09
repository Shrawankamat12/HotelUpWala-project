import { describe, expect, it } from 'vitest';
import { getHomepageSectionLayout, mergeHomepageHotels } from './homepageSections.js';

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

  describe('mergeHomepageHotels', () => {
    it('puts featured hotels first and appends unique popular hotels in API order', () => {
      const featured = [{ id: 'a', hotelName: 'Featured A' }, { slug: 'featured-b', hotelName: 'Featured B' }];
      const popular = [{ slug: 'featured-b', hotelName: 'Duplicate' }, { id: 'c', hotelName: 'Popular C' }, { id: 'd', hotelName: 'Popular D' }];

      expect(mergeHomepageHotels(featured, popular)).toEqual([
        featured[0],
        featured[1],
        popular[1],
        popular[2],
      ]);
    });

    it('keeps the configured default section order with newsletter before about', () => {
      const layout = getHomepageSectionLayout();
      expect(layout.findIndex((section) => section.key === 'newsletter'))
        .toBeLessThan(layout.findIndex((section) => section.key === 'about'));
    });
  });

  it('ignores unknown keys and defaults all sections to visible', () => {
    const layout = getHomepageSectionLayout([{ key: 'retired-section', visible: false }]);
    expect(layout.every((section) => section.visible)).toBe(true);
    expect(layout.some((section) => /review|testimonial/i.test(section.key))).toBe(false);
  });
});
