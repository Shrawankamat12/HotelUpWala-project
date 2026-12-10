import { ArrowRight, Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

export default function HotelGallery({ images, hotelName }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const dialogRef = useRef(null);
  const initiatingRef = useRef(null);

  const restoreGalleryFocus = useCallback(() => {
    window.requestAnimationFrame(() => {
      if (initiatingRef.current?.isConnected) initiatingRef.current.focus();
      initiatingRef.current = null;
    });
  }, []);

  const closeGallery = useCallback(() => {
    setActiveIndex(null);
    restoreGalleryFocus();
  }, [restoreGalleryFocus]);
  const galleryOpen = activeIndex !== null;

  useEffect(() => {
    if (!galleryOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setActiveIndex(null);
        restoreGalleryFocus();
      }
      if (event.key === 'ArrowLeft') setActiveIndex((current) => (current - 1 + images.length) % images.length);
      if (event.key === 'ArrowRight') setActiveIndex((current) => (current + 1) % images.length);
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        ));
        if (!focusable.length) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!dialogRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.body.classList.add('gallery-open');
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('gallery-open');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [galleryOpen, images.length, restoreGalleryFocus]);

  useEffect(() => {
    if (!galleryOpen) return undefined;
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.querySelector('.gallery-lightbox-close')?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [galleryOpen]);

  if (!images.length) {
    return <div className="detail-gallery-empty"><span>{hotelName}</span><p>More photographs coming soon</p></div>;
  }

  const move = (step) => setActiveIndex((current) => (current + step + images.length) % images.length);
  const visible = images.slice(0, 5);

  return (
    <>
      <div className="hd-gallery-wrap">
        <div className={`hd-gallery hd-gallery-${visible.length}`}>
          {visible.map((image, index) => (
            <button
              type="button"
              key={`${image}-${index}`}
              className="hd-gallery-item"
              onClick={(event) => {
                initiatingRef.current = event.currentTarget;
                setActiveIndex(index);
              }}
              aria-label={`View ${hotelName} photo ${index + 1}`}
            >
              <span className="hd-gallery-fallback" aria-hidden="true">{hotelName}</span>
              <img
                src={image}
                alt={`${hotelName} view ${index + 1}`}
                loading={index === 0 ? 'eager' : 'lazy'}
                onError={(event) => { event.currentTarget.hidden = true; }}
              />
              {index === 0 && (
                <span className="hd-photo-count"><Camera size={15} /> 1 / {images.length}</span>
              )}
            </button>
          ))}
        </div>
        {images.length > 1 && (
          <button
            type="button"
            className="hd-view-all"
            onClick={(event) => {
              initiatingRef.current = event.currentTarget;
              setActiveIndex(0);
            }}
            aria-label={`View all ${images.length} photos of ${hotelName}`}
          >
            View All Photos <ArrowRight size={16} />
          </button>
        )}
      </div>
      {activeIndex !== null && (
        <div ref={dialogRef} className="gallery-lightbox" role="dialog" aria-modal="true" aria-label={`${hotelName} photo gallery`}>
          <button type="button" className="gallery-lightbox-close" onClick={closeGallery} aria-label="Close gallery"><X size={22} /></button>
          <button type="button" className="gallery-lightbox-nav previous" onClick={() => move(-1)} aria-label="Previous photo"><ChevronLeft size={28} /></button>
          <img
            src={images[activeIndex]}
            alt={`${hotelName} view ${activeIndex + 1}`}
            onError={(event) => { event.currentTarget.hidden = true; }}
          />
          <button type="button" className="gallery-lightbox-nav next" onClick={() => move(1)} aria-label="Next photo"><ChevronRight size={28} /></button>
          <span className="gallery-lightbox-count">{activeIndex + 1} / {images.length}</span>
        </div>
      )}
    </>
  );
}