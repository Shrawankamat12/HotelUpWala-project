import { describe, expect, it } from 'vitest';
import { EDITORIAL_PHOTOS, getHeroImages, getHeroSlides } from './heroImages.js';

describe('getHeroImages', () => {
  it('uses only active, published hero banners instead of unrelated hotel images', () => {
    const images = getHeroImages({
      banners: [
        { id: 'hero-one', title: 'First', active: true, placement: 'hero', image: '/assets/hero.jpg' },
        { active: false, placement: 'hero', image: '/assets/inactive.jpg' },
        { active: true, placement: 'promo', image: '/assets/promo.jpg' },
        { active: true, placement: 'hero', image: 'https://picsum.photos/seed/placeholder/800/520' },
      ],
      destinations: [
        { image: '/assets/destination.jpg' },
      ],
      featuredHotels: [{ images: ['/assets/hotel.jpg', '/assets/hotel-2.jpg'] }],
    });

    expect(images).toEqual(['/assets/hero.jpg']);
    expect(getHeroSlides({ banners: [{ id: 'hero-one', title: 'First', subtitle: 'Welcome', buttonText: 'See stays', linkUrl: '/hotels', active: true, placement: 'hero', image: '/assets/hero.jpg' }] })[0]).toMatchObject({
      id: 'hero-one',
      title: 'First',
      subtitle: 'Welcome',
      buttonText: 'See stays',
      linkUrl: '/hotels',
    });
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
