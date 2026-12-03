import { describe, expect, it } from 'vitest';
import { customerImageUrl } from './media.js';

describe('customerImageUrl', () => {
  it('rejects placeholder photography and external image services', () => {
    expect(customerImageUrl('https://picsum.photos/seed/hotel/800/520')).toBe('');
    expect(customerImageUrl('https://images.unsplash.com/photo-123')).toBe('');
  });

  it('keeps API uploads and local app assets', () => {
    expect(customerImageUrl('/uploads/hotels/stay.webp')).toContain('/uploads/hotels/stay.webp');
    expect(customerImageUrl('/assets/property.webp')).toBe('/assets/property.webp');
  });

  it('allows only Cloudinary image delivery and rejects unrelated external hosts', () => {
    const cloudinaryImage = 'https://res.cloudinary.com/hotelupwala/image/upload/v1/hotels/stay.jpg';
    expect(customerImageUrl(cloudinaryImage)).toBe(cloudinaryImage);
    expect(customerImageUrl('https://res.cloudinary.com.evil.example/image/upload/stay.jpg')).toBe('');
    expect(customerImageUrl('https://images.example.com/stay.jpg')).toBe('');
    expect(customerImageUrl('https://res.cloudinary.com/hotelupwala/raw/upload/file.pdf')).toBe('');
  });
});
