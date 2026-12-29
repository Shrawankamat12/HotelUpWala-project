import { ArrowRight, Camera, ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function HotelGallery({ images, categories = [], hotelName }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const [filter, setFilter] = useState('all');
  const tabs = [...new Set(categories)];
  // The lightbox shows the chosen category; the page grid always shows everything.
  const shown = filter === 'all' ? images : images.filter((_, i) => categories[i] === filter);

  useEffect(() => {
    if (activeIndex === null) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setActiveIndex(null);
      if (event.key === 'ArrowLeft') setActiveIndex((current) => (current - 1 + shown.length) % shown.length);
      if (event.key === 'ArrowRight') setActiveIndex((current) => (current + 1) % shown.length);
    };
    document.body.classList.add('gallery-open');
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('gallery-open');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, shown.length]);

  if (!images.length) {
    return (
      <div className="detail-gallery-empty hd-gallery-empty">
        <span className="hd-gallery-empty-mark" aria-hidden="true">
          <Images size={28} />
        </span>
        <span className="hd-gallery-empty-title">{hotelName}</span>
        <p>Curated photographs coming soon</p>
      </div>
    );
  }

  const move = (step) => setActiveIndex((current) => (current + step + shown.length) % shown.length);
  const visible = images.slice(0, 5);
  const extraCount = Math.max(0, images.length - visible.length);

  return (
    <>
      <div className="hd-gallery-wrap">
        <div className={`hd-gallery hd-gallery-${visible.length}`}>
          {visible.map((image, index) => (
            <button
              type="button"
              key={`${image}-${index}`}
              className="hd-gallery-item"
              onClick={() => { setFilter('all'); setActiveIndex(index); }}
              aria-label={`View ${hotelName} photo ${index + 1}`}
            >
              <img src={image} alt={`${hotelName} view ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} />
              {index === 0 && (
                <span className="hd-photo-count">
                  <Camera size={14} aria-hidden="true" />
                  <span>1 / {images.length}</span>
                </span>
              )}
              {index === visible.length - 1 && extraCount > 0 && visible.length >= 4 && (
                <span className="hd-gallery-more-scrim" aria-hidden="true">
                  +{extraCount} more
                </span>
              )}
            </button>
          ))}
        </div>
        {images.length > 1 && (
          <button
            type="button"
            className="hd-view-all"
            onClick={() => { setFilter('all'); setActiveIndex(0); }}
            aria-label={`View all ${images.length} photos of ${hotelName}`}
          >
            <Images size={15} aria-hidden="true" />
            <span>View all {images.length} photos</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      {activeIndex !== null && (
        <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label={`${hotelName} photo gallery`}>
          <button type="button" className="gallery-lightbox-close" onClick={() => setActiveIndex(null)} aria-label="Close gallery">
            <X size={22} />
          </button>
          {tabs.length > 1 && (
            <div className="hd-lightbox-tabs" role="tablist" aria-label="Filter gallery photos">
              {['all', ...tabs].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={filter === tab}
                  onClick={() => { setFilter(tab); setActiveIndex(0); }}
                  className={`hd-lightbox-tab ${filter === tab ? 'is-active' : ''}`}
                >
                  {tab === 'all' ? `All (${images.length})` : tab}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="gallery-lightbox-nav previous" onClick={() => move(-1)} aria-label="Previous photo">
            <ChevronLeft size={26} />
          </button>
          <img src={shown[activeIndex]} alt={`${hotelName} view ${activeIndex + 1}`} />
          <button type="button" className="gallery-lightbox-nav next" onClick={() => move(1)} aria-label="Next photo">
            <ChevronRight size={26} />
          </button>
          <span className="gallery-lightbox-count" aria-live="polite">
            {activeIndex + 1} / {shown.length}
          </span>
        </div>
      )}
    </>
  );
}
