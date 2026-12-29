import {
  BriefcaseBusiness, Bus, Compass, GraduationCap, HeartPulse,
  Landmark, MapPin, Navigation, PartyPopper, ShoppingBag, Utensils,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchNearbyPlaces,
  formatDistance,
  NEARBY_CATEGORIES,
  readNearbyCache,
  writeNearbyCache,
} from '../utils/nearbyPlaces.js';

const categoryIcons = {
  restaurants: Utensils,
  business: BriefcaseBusiness,
  events: PartyPopper,
  attractions: Landmark,
  shopping: ShoppingBag,
  transport: Bus,
  hospitals: HeartPulse,
  education: GraduationCap,
};

const PAGE_SIZE = 10;

// Photo na ho to us jagah ke area ki OpenStreetMap tile
function areaTileUrl(latitude, longitude, zoom = 16) {
  const size = 2 ** zoom;
  const radians = latitude * (Math.PI / 180);
  const x = Math.floor(((longitude + 180) / 360) * size);
  const y = Math.floor(((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) * size);
  return `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
}

function PlaceImage({ place, Icon: _Icon, className }) {
  const [failed, setFailed] = useState(0);
  const sources = [place.image, areaTileUrl(place.latitude, place.longitude)].filter(Boolean);
  const src = sources[failed];
  const FallbackIcon = _Icon;
  return (
    <div className={`${className} relative grid h-[138px] w-full place-items-center overflow-hidden`}>
      {src
        ? <img key={src} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" referrerPolicy="strict-origin-when-cross-origin" src={src} alt="" loading="lazy" onError={() => setFailed((count) => count + 1)} />
        : <FallbackIcon size={34} />}
      {src && src !== place.image && (
        <span className="absolute bottom-2 left-2 rounded-md border border-[#e3e8ee] bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-navy shadow-sm">
          Area map
        </span>
      )}
    </div>
  );
}

export default function NearbyPlaces({ latitude, longitude, hotelName }) {
  const listRef = useRef(null);
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('all');
  const [count, setCount] = useState(PAGE_SIZE);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      setLoading(false);
      setError('Map coordinates are not available for this stay.');
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setPlaces([]);
    setCategory('all');
    setCount(PAGE_SIZE);
    const cached = readNearbyCache(latitude, longitude);
    if (cached) {
      setPlaces(cached);
      setLoading(false);
      return () => controller.abort();
    }
    fetchNearbyPlaces(latitude, longitude, controller.signal)
      .then((data) => {
        writeNearbyCache(latitude, longitude, data);
        setPlaces(data);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError('Nearby places could not be loaded right now.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [latitude, longitude]);

  const filtered = useMemo(
    () => category === 'all' ? places : places.filter((place) => place.category === category),
    [category, places]
  );
  const visible = filtered.slice(0, count);
  const availableCategories = NEARBY_CATEGORIES.filter((item) =>
    item.id === 'all' || places.some((place) => place.category === item.id)
  );

  const selectCategory = (id) => {
    setCategory(id);
    setCount(PAGE_SIZE);
    if (listRef.current) listRef.current.scrollLeft = 0;
  };

  const handleListScroll = (event) => {
    const list = event.currentTarget;
    const nearBottom = list.scrollWidth - list.scrollLeft - list.clientWidth < 300;
    if (nearBottom && count < filtered.length) {
      setCount(Math.min(count + PAGE_SIZE, filtered.length));
    }
  };

  // Row apne aap aage badhti hai; hover, touch ya keyboard focus par rukti hai
  useEffect(() => {
    if (paused || loading || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => {
      const list = listRef.current;
      if (!list) return;
      const atEnd = list.scrollWidth - list.scrollLeft - list.clientWidth < 4;
      if (atEnd) list.scrollTo({ left: 0, behavior: 'smooth' });
      else list.scrollBy({ left: 262, behavior: 'smooth' });
    }, 2800);
    return () => window.clearInterval(timer);
  }, [paused, loading, category]);

  return (
    <section
      className="hd-section"
      id="nearby"
      aria-labelledby="hd-nearby-title"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <header className="hd-info-head mb-0 flex items-center gap-3.5">
          <span className="hd-info-icon grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border border-[#f5d88e] bg-gradient-to-br from-[#fff8eb] to-[#fde8b6] text-[#8a5a06]">
            <Compass size={20} />
          </span>
          <div>
            <span className="hd-eyebrow mb-0.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-[#e8821a]">
              Around {hotelName ? hotelName : 'the neighbourhood'}
            </span>
            <h2 className="m-0 font-serif text-[24px] leading-[1.2] text-navy max-[640px]:text-[20px]" id="hd-nearby-title">
              Nearby places
            </h2>
          </div>
        </header>
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#e3e8ee] bg-[#f6f8fb] px-3 text-[12px] font-semibold text-navy">
          <Navigation size={13} className="text-[#e8821a]" /> Within 10 km
        </span>
      </div>

      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          <div className="mb-3.5 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter nearby places">
            {availableCategories.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-4 text-[12.5px] font-semibold transition ${
                  category === item.id
                    ? 'border-navy bg-navy text-white shadow-sm'
                    : 'border-[#e3e8ee] bg-white text-navy hover:border-[#cdd7e1] hover:bg-[#f6f8fb]'
                }`}
                aria-pressed={category === item.id}
                onClick={() => selectCategory(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {loading && (
            <div className="rounded-[14px] border border-[#e3e8ee] bg-[#f6f8fb] px-4 py-6 text-[13px] text-slate-600" role="status">
              Finding places close to this stay…
            </div>
          )}
          {!loading && error && (
            <div className="rounded-[14px] border border-[#f5d0cb] bg-[#fdf1ef] px-4 py-5 text-[13px] text-[#9b4e45]" role="alert">
              {error}
            </div>
          )}
          {!loading && !error && filtered.length === 0 && (
            <div className="rounded-[14px] border border-[#e3e8ee] bg-[#f6f8fb] px-4 py-6 text-[13px] text-slate-600">
              No {category === 'all' ? 'nearby places' : category} found within 10 km.
            </div>
          )}
          {!loading && !error && visible.length > 0 && (
            <>
              <div
                className="flex snap-x gap-3.5 overflow-x-auto pb-2.5 [scrollbar-width:thin]"
                ref={listRef}
                onScroll={handleListScroll}
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onTouchStart={() => setPaused(true)}
                onTouchEnd={() => setPaused(false)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                tabIndex={0}
                role="region"
                aria-label="Nearby places list"
              >
                {visible.map((place) => {
                  const Icon = categoryIcons[place.category] || Landmark;
                  const categoryLabel = NEARBY_CATEGORIES.find((item) => item.id === place.category)?.label;
                  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`;
                  const actionClass = 'grid h-8 w-8 place-items-center rounded-full border border-[#e3e8ee] bg-[#f6f8fb] text-navy transition hover:border-navy hover:bg-navy hover:text-white';
                  return (
                    <article
                      className="group flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-[16px] border border-[#e3e8ee] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#f0cf84] hover:shadow-[0_10px_24px_rgba(16,42,67,0.08)]"
                      key={place.id}
                    >
                      <PlaceImage place={place} Icon={Icon} className="bg-[#eef2f7] text-slate-500" />
                      <div className="flex flex-1 flex-col p-3.5">
                        {categoryLabel && (
                          <span className="mb-1 inline-block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c66a24]">
                            {categoryLabel}
                          </span>
                        )}
                        <h3 className="m-0 truncate font-sans text-[14px] font-semibold text-navy" title={place.name}>
                          {place.name}
                        </h3>
                        {place.address && (
                          <p className="m-0 mt-0.5 truncate text-[12px] text-slate-500" title={place.address}>
                            {place.address}
                          </p>
                        )}
                        <span className="mt-1.5 block text-[11.5px] font-medium text-slate-600 tabular-nums">
                          Approx. {formatDistance(place.distance)} away
                        </span>
                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#eef2f6] pt-2.5 mt-3">
                          <span className="text-[11px] font-semibold text-slate-500">Map &amp; route</span>
                          <div className="flex gap-1.5">
                            <a
                              className={actionClass}
                              href={`https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=16/${place.latitude}/${place.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`View ${place.name} on map`}
                            >
                              <MapPin size={14} />
                            </a>
                            <a
                              className={actionClass}
                              href={directionsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Directions to ${place.name}`}
                            >
                              <Navigation size={14} />
                            </a>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              <small className="mt-1.5 block text-[12px] text-slate-500 tabular-nums">
                Showing {visible.length} of {filtered.length}{visible.length < filtered.length ? ' · scroll for more' : ''}
              </small>
            </>
          )}
        </div>
      </div>
      <small className="mt-3 block text-right text-[11.5px] text-slate-500">
        Place data © <a className="underline hover:text-navy" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>
      </small>
    </section>
  );
}
