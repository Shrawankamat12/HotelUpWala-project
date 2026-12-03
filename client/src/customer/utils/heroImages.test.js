import { describe, expect, it } from 'vitest';
import { EDITORIAL_PHOTOS, getHeroImages } from './heroImages.js';

describe('getHeroImages', () => {
  it('uses active hero banners and unique API images, capped at five', () => {
    const images = getHeroImages({
      banners: [
        { active: true, placement: 'hero', image: '/assets/hero.jpg' },
        { active: false, placement: 'hero', image: '/assets/inactive.jpg' },
        { active: true, placement: 'promo', image: '/assets/promo.jpg' },
        { active: true, placement: 'hero', image: 'https://picsum.photos/seed/placeholder/800/520' },
      ],
      destinations: [
        { image: '/assets/destination.jpg' },
        { image: '/assets/hero.jpg' },
        { image: '/assets/destination-2.jpg' },
      ],
      featuredHotels: [{ images: ['/assets/hotel.jpg', '/assets/hotel-2.jpg'] }],
    });

    expect(images).toEqual([
      '/assets/hero.jpg',
      '/assets/destination.jpg',
      '/assets/destination-2.jpg',
      '/assets/hotel.jpg',
      '/assets/hotel-2.jpg',
    ]);
  });

  it('uses the bundled editorial photos when all API images are rejected', () => {
    const images = getHeroImages({
      banners: [{ active: true, placement: 'hero', image: 'https://picsum.photos/seed/banner/800/520' }],
      destinations: [{ image: 'https://images.unsplash.com/photo-123' }],
      featuredHotels: [{ image: 'https://images.example.com/hotel.jpg' }],
    });

    expect(images).toEqual(EDITORIAL_PHOTOS.map((photo) => photo.src));
    expect(images).toHaveLength(5);
  });
});
