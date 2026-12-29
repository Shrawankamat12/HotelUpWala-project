import { ExternalLink, Landmark, MapPin, Navigation } from 'lucide-react';
import { useEffect, useState } from 'react';
import { destinationFor, fetchDestinations } from '../utils/destinations.js';
import { formatDistance, haversineKm } from '../utils/nearbyPlaces.js';

const PAGE_SIZE = 8;

export default function ExploreDestination({ city, latitude, longitude }) {
  const destination = destinationFor(city);
  const name = destination?.name;
  const [state, setState] = useState({ places: [], loading: true, error: false });
  const [region, setRegion] = useState('All');
  const [count, setCount] = useState(PAGE_SIZE);

  useEffect(() => {
    if (!name) return undefined;
    const controller = new AbortController();
    setState({ places: [], loading: true, error: false });
    setRegion('All');
    setCount(PAGE_SIZE);
    fetchDestinations(destinationFor(city).places, controller.signal)
      .then((places) => setState({ places, loading: false, error: false }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ places: [], loading: false, error: true });
      });
    return () => controller.abort();
  }, [name]);

  if (!destination) return null;
  const hasHotel = Number.isFinite(latitude) && Number.isFinite(longitude);
  const places = state.places
    .map((place) => ({ ...place, distance: hasHotel ? haversineKm({ latitude, longitude }, place) : null }))
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  const filtered = region === 'All' ? places : places.filter((place) => place.region === region);
  const regions = Object.keys(destination.places);

  return (
    <section
      className="hd-section mt-8"
      aria-labelledby="explore-title"
    >
      <header className="hd-info-head mb-5 flex items-center gap-3.5">
        <span className="hd-info-icon grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border border-[#f5d88e] bg-gradient-to-br from-[#fff8eb] to-[#fde8b6] text-[#8a5a06]">
          <Landmark size={20} />
        </span>
        <div>
          <span className="hd-eyebrow mb-0.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-[#e8821a]">
            Destination guide
          </span>
          <h2 id="explore-title" className="m-0 font-serif text-[24px] leading-[1.2] text-navy max-[640px]:text-[20px]">
            Explore {name}
          </h2>
        </div>
      </header>

      {regions.length > 1 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter by area">
          {['All', ...regions].map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={region === item}
              onClick={() => { setRegion(item); setCount(PAGE_SIZE); }}
              className={`h-9 shrink-0 rounded-full border px-4 text-[12.5px] font-semibold transition ${
                region === item
                  ? 'border-navy bg-navy text-white shadow-sm'
                  : 'border-[#e3e8ee] bg-white text-navy hover:border-[#cdd7e1] hover:bg-[#f6f8fb]'
              }`}
            >
              {item === 'All' ? `All ${name}` : item}
            </button>
          ))}
        </div>
      )}

      {state.loading && (
        <p className="rounded-[14px] border border-[#e3e8ee] bg-[#f6f8fb] px-4 py-6 text-[13px] text-slate-600" role="status">
          Loading destinations…
        </p>
      )}
      {state.error && (
        <p className="rounded-[14px] border border-[#f5d0cb] bg-[#fdf1ef] px-4 py-5 text-[13px] text-[#9b4e45]" role="alert">
          Destinations could not be loaded right now.
        </p>
      )}
      {!state.loading && !state.error && filtered.length === 0 && (
        <p className="rounded-[14px] border border-[#e3e8ee] bg-[#f6f8fb] px-4 py-6 text-[13px] text-slate-600">
          No mapped destinations found for this area.
        </p>
      )}

      {!state.loading && !state.error && filtered.length > 0 && (
        <div className="grid grid-cols-4 gap-3.5 max-[1100px]:grid-cols-2 max-[560px]:grid-cols-1">
          {filtered.slice(0, count).map((place) => (
            <article
              key={place.id}
              className="group flex flex-col overflow-hidden rounded-[16px] border border-[#e3e8ee] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#f0cf84] hover:shadow-[0_10px_24px_rgba(16,42,67,0.08)]"
            >
              {place.image && (
                <div className="h-[146px] w-full overflow-hidden bg-[#eef2f7]">
                  <img
                    src={place.image}
                    alt={place.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
              )}
              <div className="flex flex-1 flex-col p-3.5 text-[12px] text-slate-500">
                <span className="mb-1 inline-block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c66a24]">
                  {place.region}
                </span>
                <h3 className="m-0 font-sans text-[14.5px] font-semibold leading-snug text-navy">{place.name}</h3>
                {place.distance !== null && (
                  <p className="my-1.5 text-[12px] text-slate-600 tabular-nums">
                    Approx. {formatDistance(place.distance)} straight-line
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-[#eef2f6] pt-2.5 mt-3 text-[12px] font-semibold text-navy">
                  <a
                    className="inline-flex items-center gap-1 hover:text-[#c66a24]"
                    href={`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin size={12} /> Map
                  </a>
                  <a
                    className="inline-flex items-center gap-1 hover:text-[#c66a24]"
                    href={`https://www.google.com/maps/dir/?api=1${hasHotel ? `&origin=${latitude},${longitude}` : ''}&destination=${place.latitude},${place.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation size={12} /> Directions
                  </a>
                  <a
                    className="ml-auto inline-flex items-center gap-1 text-slate-500 hover:text-navy"
                    href={place.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Source <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {count < filtered.length && (
        <button
          type="button"
          className="mt-5 inline-flex h-10 items-center justify-center rounded-full border border-navy bg-white px-6 text-[13px] font-semibold text-navy transition hover:bg-navy hover:text-white"
          onClick={() => setCount(count + PAGE_SIZE)}
        >
          Load more places
        </button>
      )}
      <small className="mt-3.5 block text-[11.5px] text-slate-500">
        Locations and photos from Wikipedia. Check opening status before visiting.
      </small>
    </section>
  );
}
