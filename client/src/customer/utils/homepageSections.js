export const HOMEPAGE_SECTIONS = [
  { key: 'hero', label: 'Hero slider', order: 0 },
  { key: 'destinations', label: 'Popular destinations', order: 10 },
  { key: 'propertyTypes', label: 'Property types', order: 20 },
  { key: 'featuredHotels', label: 'Popular hotels', order: 30 },
  { key: 'trust', label: 'Trust highlights', order: 40 },
  { key: 'offers', label: 'Offers and promotions', order: 50 },
  { key: 'newsletter', label: 'Newsletter', order: 60 },
  { key: 'about', label: 'About HotelUpWala', order: 70 },
];

export function mergeHomepageHotels(featuredHotels, popularHotels) {
  const seen = new Set();
  const merged = [];
  [...(Array.isArray(featuredHotels) ? featuredHotels : []), ...(Array.isArray(popularHotels) ? popularHotels : [])]
    .forEach((hotel) => {
      if (!hotel) return;
      const identity = hotel.slug || hotel.id || hotel._id;
      if (identity) {
        if (seen.has(String(identity))) return;
        seen.add(String(identity));
      }
      merged.push(hotel);
    });
  return merged;
}

export function getHomepageSectionLayout(configuredSections) {
  const configured = new Map(
    (Array.isArray(configuredSections) ? configuredSections : [])
      .filter((section) => HOMEPAGE_SECTIONS.some((known) => known.key === section.key))
      .map((section) => [section.key, section]),
  );

  return HOMEPAGE_SECTIONS
    .map((section) => {
      const saved = configured.get(section.key);
      return {
        ...section,
        order: Number.isInteger(saved?.order) ? saved.order : section.order,
        visible: saved?.visible !== false,
      };
    })
    .sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));
}
