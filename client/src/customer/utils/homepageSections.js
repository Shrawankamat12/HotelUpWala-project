export const HOMEPAGE_SECTIONS = [
  { key: 'hero', label: 'Hero slider', order: 0 },
  { key: 'trust', label: 'Trust highlights', order: 10 },
  { key: 'destinations', label: 'Places to begin', order: 20 },
  { key: 'propertyTypes', label: 'Property types', order: 30 },
  { key: 'featuredHotels', label: 'Featured hotels', order: 40 },
  { key: 'offers', label: 'Offers and promotions', order: 50 },
  { key: 'about', label: 'About HotelUpWala', order: 60 },
  { key: 'newsletter', label: 'Newsletter', order: 70 },
];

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
