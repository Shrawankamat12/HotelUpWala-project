import { describe, expect, it } from 'vitest';
import { DEFAULT_HERO_PHOTO, FALLBACK_HERO_PHOTOS, getHeroImages, getHeroSlides } from './heroImages.js';

describe('getHeroImages', () => {
  it('uses only active, published hero banners instead of unrelated hotel images', () => {
    const images = getHeroImages({
      banners: [
        { id: 'hero-one', title: 'First', active: true, placement: 'hero', image: '/assets/hero.jpg' },
        { active: false, placement: 'hero', image: '/assets/inactive.jpg' },
        { active: true, placement: 'promo', image: '/assets/promo.jpg' },
        { active: true, placement: 'hero', image: 'https://picsum.photos/seed/placeholder/800/520' },
        { id: 'hero-two', active: true, placement: 'hero', image: '/assets/hero-two.jpg' },
      ],
      destinations: [
        { image: '/assets/destination.jpg' },
      ],
      featuredHotels: [{ images: ['/assets/hotel.jpg', '/assets/hotel-2.jpg'] }],
    });

    expect(images).toEqual(['/assets/hero.jpg', '/assets/hero-two.jpg']);
    expect(getHeroSlides({ banners: [{ id: 'hero-one', title: 'First', subtitle: 'Welcome', buttonText: 'See stays', linkUrl: '/hotels', active: true, placement: 'hero', image: '/assets/hero.jpg' }] })[0]).toMatchObject({
      id: 'hero-one',
      title: 'First',
      subtitle: 'Welcome',
      buttonText: 'See stays',
      linkUrl: '/hotels',
    });
  });

  it('uses four bundled premium fallback photos when all API images are rejected', () => {
    const slides = getHeroSlides({
      banners: [{ active: true, placement: 'hero', image: 'https://picsum.photos/seed/banner/800/520' }],
      destinations: [{ image: 'https://images.unsplash.com/photo-123' }],
      featuredHotels: [{ image: 'https://images.example.com/hotel.jpg' }],
    });

    expect(slides).toHaveLength(4);
    expect(slides.map((slide) => slide.image)).toEqual(FALLBACK_HERO_PHOTOS.map((photo) => photo.src));
    expect(slides[0]).toMatchObject({
      image: DEFAULT_HERO_PHOTO.src,
      credit: {
        title: DEFAULT_HERO_PHOTO.title,
        license: 'CC BY-SA 3.0',
        adaptation: 'Cropped for the hero; dark overlay applied',
      },
    });
    expect(getHeroImages({})).toEqual(FALLBACK_HERO_PHOTOS.map((photo) => photo.src));
  });

  it('uses admin-configured default heroTitle and heroSubtitle when provided', () => {
    const slides = getHeroSlides({
      heroTitle: 'Custom Heading\nOnly at HotelUpWala',
      heroSubtitle: 'Custom subtitle from admin.',
    });
    expect(slides[0].title).toBe('Custom Heading\nOnly at HotelUpWala');
    expect(slides[0].subtitle).toBe('Custom subtitle from admin.');
  });
});
