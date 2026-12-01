// Converted from the static site's js/data.js. Original names, prices, ratings and relationships are preserved.
// Deviations (documented in docs/DATABASE_SCHEMA.md): hotel 8 propertyType set to "Resort" (its name says so) so the
// "Resorts" tile is not empty; approximate city-centre coordinates were added (not in the original data).

export const CITIES = [
  { name: 'Delhi', state: 'Delhi', lat: 28.6139, lng: 77.209, popular: true },
  { name: 'Goa', state: 'Goa', lat: 15.518, lng: 73.762, popular: true },
  { name: 'Mumbai', state: 'Maharashtra', lat: 18.944, lng: 72.823, popular: true },
  { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873, popular: true },
  { name: 'Manali', state: 'Himachal Pradesh', lat: 32.2396, lng: 77.1887, popular: true },
  { name: 'Shimla', state: 'Himachal Pradesh', lat: 31.1048, lng: 77.1734, popular: true },
  { name: 'Agra', state: 'Uttar Pradesh', lat: 27.1751, lng: 78.0421, popular: true },
  { name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lng: 77.5946, popular: true },
];

export const CATEGORIES = [
  { name: 'Luxury', icon: 'fa-crown' },
  { name: 'Budget', icon: 'fa-wallet' },
  { name: 'Resorts', icon: 'fa-umbrella-beach', match: { field: 'propertyType', value: 'Resort' } },
  { name: 'Business', icon: 'fa-briefcase' },
  { name: 'Family', icon: 'fa-people-roof' },
  { name: 'Couple Friendly', icon: 'fa-heart', match: { field: 'coupleFriendly', value: 'true' } },
  { name: 'Boutique', icon: 'fa-gem' },
  { name: 'Beach Resorts', icon: 'fa-water' },
];

export const AMENITIES = [
  { name: 'Wi-Fi', icon: 'fa-wifi', filterable: true }, { name: 'Breakfast', icon: 'fa-mug-hot', filterable: true },
  { name: 'Pool', icon: 'fa-person-swimming', filterable: true }, { name: 'Gym', icon: 'fa-dumbbell', filterable: true },
  { name: 'Spa', icon: 'fa-spa', filterable: true }, { name: 'Beach', icon: 'fa-umbrella-beach' },
  { name: 'Kids Club', icon: 'fa-children' }, { name: 'Bonfire', icon: 'fa-fire' }, { name: 'Restaurant', icon: 'fa-utensils' },
  { name: 'Room Service', icon: 'fa-bell-concierge' }, { name: 'Parking', icon: 'fa-square-parking' },
  { name: 'Air Conditioning', icon: 'fa-snowflake' }, { name: 'Laundry', icon: 'fa-shirt' },
];
export const COMMON_AMENITIES = ['Room Service', 'Parking', 'Air Conditioning', 'Laundry']; // shown on every hotel in the static site

export const ROOM_TEMPLATES = [
  { key: 'r1', name: 'Standard Room', bed: '1 Queen Bed', guests: 2, size: '260 sq ft', bf: false, m: 1 },
  { key: 'r2', name: 'Deluxe Room', bed: '1 King Bed', guests: 3, size: '340 sq ft', bf: true, m: 1.3 },
  { key: 'r3', name: 'Executive Suite', bed: 'King Bed + Sofa Bed', guests: 4, size: '520 sq ft', bf: true, m: 1.8 },
];

// [id, name, city, category, stars, rating(0-10), reviewCount, price, discountPct, amenities, address line, coupleFriendly]
const H = [
  [1, 'The Imperial Heritage', 'Delhi', 'Luxury', 5, 9.2, 2410, 14500, 20, ['Pool', 'Wi-Fi', 'Breakfast', 'Spa'], 'Janpath, Connaught Place', true],
  [2, 'Aerocity Business Inn', 'Delhi', 'Business', 4, 8.6, 1320, 6200, 15, ['Wi-Fi', 'Breakfast', 'Gym'], 'Aerocity, IGI Airport Road', false],
  [3, 'Sunset Bay Resort', 'Goa', 'Beach Resorts', 5, 9.0, 1890, 11800, 25, ['Pool', 'Wi-Fi', 'Breakfast', 'Beach'], 'Candolim Beach Road', true],
  [4, 'Palm Grove Budget Stay', 'Goa', 'Budget', 3, 8.1, 960, 2400, 10, ['Wi-Fi', 'Breakfast'], 'Calangute-Baga Road', false],
  [5, 'Marine Drive Grand', 'Mumbai', 'Luxury', 5, 9.1, 3120, 16900, 18, ['Pool', 'Wi-Fi', 'Breakfast', 'Spa'], 'Netaji Subhash Road, Marine Drive', true],
  [6, 'Bandra Urban Suites', 'Mumbai', 'Business', 4, 8.4, 1105, 7400, 12, ['Wi-Fi', 'Gym', 'Breakfast'], 'Linking Road, Bandra West', false],
  [7, 'Rambagh Palace Haveli', 'Jaipur', 'Luxury', 5, 9.4, 2760, 18500, 22, ['Pool', 'Wi-Fi', 'Breakfast', 'Spa'], 'Bhawani Singh Road', true],
  [8, 'Pink City Family Resort', 'Jaipur', 'Family', 4, 8.5, 1450, 5600, 20, ['Pool', 'Wi-Fi', 'Breakfast', 'Kids Club'], 'Amer Road', false],
  [9, 'Himalayan Snow Lodge', 'Manali', 'Boutique', 4, 8.8, 1230, 5200, 15, ['Wi-Fi', 'Breakfast', 'Bonfire'], 'Old Manali Road', true],
  [10, 'Mall Road Mountain Retreat', 'Shimla', 'Family', 3, 8.2, 870, 3600, 10, ['Wi-Fi', 'Breakfast'], 'The Mall Road', false],
  [11, 'Taj View Heritage', 'Agra', 'Luxury', 5, 9.0, 2050, 12900, 20, ['Pool', 'Wi-Fi', 'Breakfast', 'Spa'], 'Taj East Gate Road', true],
  [12, 'Indiranagar Tech Hotel', 'Bengaluru', 'Business', 4, 8.7, 1680, 6800, 14, ['Pool', 'Wi-Fi', 'Breakfast', 'Gym'], '100 Feet Road, Indiranagar', false],
  [13, 'Garden City Budget Inn', 'Bengaluru', 'Budget', 3, 7.9, 740, 2200, 8, ['Wi-Fi'], 'MG Road', false],
];
const PROPERTY_TYPE = { 'Beach Resorts': 'Resort', Boutique: 'Boutique Hotel', Budget: 'Budget Inn' };

export const HOTELS = H.map(([id, name, city, category, stars, rating, reviews, price, disc, amenities, address, couple]) => {
  const amen = [...amenities];
  if (['Luxury', 'Business', 'Resorts', 'Beach Resorts'].includes(category)) amen.push('Restaurant');
  return {
    id, name, city, category, stars, rating, reviews, price, disc, couple,
    amenities: [...amen, ...COMMON_AMENITIES], address,
    propertyType: id === 8 ? 'Resort' : (PROPERTY_TYPE[category] || 'Hotel'),
    vendorKey: `VEND00${(((id - 1) >> 1) % 6) + 1}`, // same assignment rule as the static site
    freeCancellation: id % 3 !== 0,                 // same (arbitrary) rule as the static site; vendors can change it
    description: `${name} offers refined comfort in the heart of ${city}, with warm hospitality, thoughtfully designed rooms and easy access to the city's best sights and dining.`,
    highlights: ['Prime central location', 'Award-winning dining', '24x7 front desk', 'Complimentary airport assistance'],
    images: [1, 2, 3].map((i) => `https://picsum.photos/seed/hotel${id}x${i}/800/520`),
  };
});

export const VENDORS = [
  ['Heritage Hospitality Pvt Ltd', 'Delhi', 9.1, 'Operates premium heritage and city properties with 25+ years of experience.'],
  ['Coastal Stays Group', 'Goa', 8.9, 'Beachside resorts and guesthouses across the Konkan coast.'],
  ['Metro Urban Hotels', 'Mumbai', 8.7, "Business-focused hotels in India's top metros."],
  ['Royal Rajputana Resorts', 'Jaipur', 9.3, 'Palace-style stays and family resorts in Rajasthan.'],
  ['Himalayan Retreats Co.', 'Manali', 8.6, 'Mountain lodges and retreats in Himachal Pradesh.'],
  ['Sunrise Hospitality LLP', 'Bengaluru', 8.8, 'Modern hotels for business and leisure travellers.'],
].map(([businessName, city, rating, about], i) => ({ key: `VEND00${i + 1}`, businessName, city, rating, about }));

export const REVIEW_POOL = [
  ['Aarav Sharma', 'Spotless rooms and superb staff. Booking was seamless!', 5],
  ['Priya Nair', 'Loved the view and the breakfast. Great value for money.', 5],
  ['Rohit Verma', 'Smooth check-in and excellent location. Will book again.', 4],
  ['Neha Kapoor', 'Great service and a beautiful property. Highly recommended.', 5],
  ['Karan Mehta', 'Clean rooms, decent food. Slightly crowded at breakfast.', 4],
  ['Sneha Iyer', 'Perfect for a family trip. Kids loved the place!', 5],
];

export const COUPONS = [
  { code: 'HOTEL10', title: 'Flat 10% off', description: 'Flat 10% off on your booking', discountType: 'percentage', value: 10, maxDiscount: 1500, minBookingAmount: 1000 },
  { code: 'WELCOME15', title: 'Welcome offer', description: '15% off for new users (first booking)', discountType: 'percentage', value: 15, maxDiscount: 2500, minBookingAmount: 2000, firstBookingOnly: true },
  { code: 'WEEKEND20', title: 'Weekend special', description: '20% off weekend stays (stay must include a Friday or Saturday night)', discountType: 'percentage', value: 20, maxDiscount: 3000, minBookingAmount: 3000, weekendOnly: true },
];

export const FAQS = [
  ['Booking', 'Search a city, pick a hotel and room, login, then complete checkout.'],
  ['Payment', 'Pay securely online through the payment gateway at checkout.'],
  ['Cancellation', 'Open My Bookings and choose Cancel Booking. Free cancellation applies only to eligible hotels.'],
  ['Refund', 'Refunds follow the hotel cancellation policy and are returned to the original payment method.'],
  ['Check-in / Check-out', 'Standard check-in is 2:00 PM and check-out is 11:00 AM unless the hotel states otherwise.'],
  ['Room availability', 'Room availability is shown in real time and is reserved for you while you complete payment.'],
  ['Property information', 'Each hotel page shows the partner property that manages it. Private owner contact details are never shown.'],
].map(([question, answer], i) => ({ question, answer, order: i }));

// Placeholder legal copy carried over from the static site. isDemoContent=true: replace with counsel-approved text.
export const CMS_PAGES = [
  { slug: 'about', title: 'About HotelUpWala', content: 'HotelUpWala is a modern hotel booking platform helping travellers discover and book great stays across India - from heritage palaces to cosy mountain lodges.', sections: [
    { key: 'mission', title: 'Our Mission', body: 'Make hotel booking simple, transparent and affordable for everyone.' },
    { key: 'vision', title: 'Our Vision', body: "To be India's most trusted stay companion." },
    { key: 'benefits', title: 'Customer Benefits', items: ['Best price guarantee', 'Free cancellation options', 'Verified guest reviews', 'Instant confirmation'] }] },
  { slug: 'privacy-policy', title: 'Privacy Policy', isDemoContent: true, content: 'PLACEHOLDER - to be replaced with legal-counsel approved text. We collect name, email, mobile number and booking details you provide, and use them to operate bookings, profiles and support.' },
  { slug: 'terms-conditions', title: 'Terms & Conditions', isDemoContent: true, content: 'PLACEHOLDER - to be replaced with legal-counsel approved text. HotelUpWala is a marketplace connecting guests with independent hotel partners. A booking is a contract between the guest and the hotel partner.' },
  { slug: 'cancellation-policy', title: 'Cancellation Policy', isDemoContent: true, content: 'PLACEHOLDER - to be replaced with legal-counsel approved text. Hotels marked Free cancellation allow cancellation up to 24 hours before check-in. Non-refundable rates cannot be refunded after booking.' },
  { slug: 'home', title: 'Homepage', published: true, sections: [
    { key: 'why-choose-us', title: 'Why Choose Us', items: ['Best price guarantee', 'Free cancellation options', 'Verified guest reviews', 'Instant confirmation'] },
    { key: 'how-it-works', title: 'How It Works', items: ['Search', 'Choose', 'Book', 'Pay', 'Stay'] }] },
];
