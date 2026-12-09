const HOMEPAGE_PROPERTY_TYPE_ORDER = [
  'Hotel',
  'Boutique Hotel',
  'Budget Inn',
  'Resort',
  'Homestay',
  'Villa',
  'Hostel',
  'Guest House',
];

export function sortHomepagePropertyTypes(propertyTypes) {
  const order = new Map(HOMEPAGE_PROPERTY_TYPE_ORDER.map((type, index) => [type, index]));
  return (Array.isArray(propertyTypes) ? propertyTypes : [])
    .map((propertyType, index) => ({ propertyType, index }))
    .sort((a, b) => (
      (order.get(a.propertyType.type) ?? HOMEPAGE_PROPERTY_TYPE_ORDER.length + a.index)
      - (order.get(b.propertyType.type) ?? HOMEPAGE_PROPERTY_TYPE_ORDER.length + b.index)
    ))
    .map(({ propertyType }) => propertyType);
}
