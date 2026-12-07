import { CalendarDays, MapPin, Search, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { extractError, formatDate, nightsBetween } from '../../utils/format.js';
import { publicApi } from '../../services/publicService.js';
import HotelCard from '../../components/ui/HotelCard.jsx';
import HotelSearchForm from '../../components/ui/HotelSearchForm.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { sanitizeHotelSearchParams } from '../utils/hotelSearchParams.js';

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Guest rating' },
  { value: 'reviews', label: 'Most reviewed' },
  { value: 'newest', label: 'Newest' },
];

function ListingSkeleton() {
  return (
    <div className="hotel-grid listing-grid" role="status" aria-busy="true">
      <span className="sr-only">Looking for lovely places to stay...</span>
      {Array.from({ length: 6 }).map((_, index) => (
        <div className="hotel-skeleton" key={index} aria-hidden="true">
          <span className="sk-image" />
          <span className="sk-line w40" />
          <span className="sk-line w80" />
          <span className="sk-line w60" />
        </div>
      ))}
    </div>
  );
}

export default function HotelsPage() {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ items: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const queryString = params.toString();
  const sanitizedQueryString = useMemo(
    () => new URLSearchParams(sanitizeHotelSearchParams(new URLSearchParams(queryString))).toString(),
    [queryString],
  );
  const filters = useMemo(
    () => Object.fromEntries(new URLSearchParams(sanitizedQueryString).entries()),
    [sanitizedQueryString],
  );

  const loadHotels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requestParams = sanitizeHotelSearchParams(new URLSearchParams(sanitizedQueryString));
      const response = await publicApi.searchHotels(requestParams);
      setResult({ items: response.data || [], meta: response.meta || null });
    } catch (err) {
      setError(extractError(err, 'We could not find stays for this search.'));
      setResult({ items: [], meta: null });
    } finally {
      setLoading(false);
    }
  }, [sanitizedQueryString]);

  useEffect(() => {
    loadHotels();
  }, [loadHotels]);

  useEffect(() => {
    if (sanitizedQueryString !== queryString) {
      setParams(new URLSearchParams(sanitizedQueryString), { replace: true });
    }
  }, [queryString, sanitizedQueryString, setParams]);

  const updateParams = (updates) => {
    const next = new URLSearchParams(sanitizeHotelSearchParams(params));
    Object.entries(updates).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setParams(next);
  };
  const setPage = (page) => {
    updateParams({ page: String(page) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const setSort = (sort) => updateParams({ sort: sort === 'recommended' ? '' : sort, page: '1' });
  const clearAll = () => setParams(new URLSearchParams());

  const cityLabel = filters.city ? filters.city.replace(/-/g, ' ') : '';
  const nights = filters.checkIn && filters.checkOut ? nightsBetween(filters.checkIn, filters.checkOut) : 0;
  const guestsChanged = (filters.adults && filters.adults !== '2')
    || (filters.children && filters.children !== '0')
    || (filters.rooms && filters.rooms !== '1');

  const chips = [];
  if (cityLabel) chips.push({ key: 'city', icon: MapPin, label: cityLabel, clear: { city: '' } });
  if (filters.q) chips.push({ key: 'q', icon: Search, label: `“${filters.q}”`, clear: { q: '' } });
  if (filters.checkIn && filters.checkOut) {
    chips.push({
      key: 'dates',
      icon: CalendarDays,
      label: `${formatDate(filters.checkIn)} – ${formatDate(filters.checkOut)}`,
      clear: { checkIn: '', checkOut: '' },
    });
  }
  if (guestsChanged) {
    const adults = Number(filters.adults || 2);
    const children = Number(filters.children || 0);
    const rooms = Number(filters.rooms || 1);
    chips.push({
      key: 'guests',
      icon: Users,
      label: `${adults} adult${adults > 1 ? 's' : ''}${children ? `, ${children} child${children > 1 ? 'ren' : ''}` : ''} · ${rooms} room${rooms > 1 ? 's' : ''}`,
      clear: { adults: '', children: '', rooms: '' },
    });
  }
  if (filters.propertyType) chips.push({ key: 'propertyType', label: filters.propertyType, clear: { propertyType: '' } });

  const total = result.meta?.total ?? result.items.length;
  const currentSort = filters.sort || 'recommended';
  const formKey = ['city', 'q', 'checkIn', 'checkOut', 'adults', 'children', 'rooms'].map((key) => filters[key] || '').join('|');

  return (
    <section className="page-section wrap listing-page">
      <div className="listing-top">
        <div>
          <span className="eyebrow">Find your next stay</span>
          <h1>{cityLabel ? `Stays in ${cityLabel}` : 'A place for your next chapter.'}</h1>
          <p>Browse stays from our hotel partners and find the one that feels right.</p>
        </div>
      </div>
      <div className="listing-search">
        <HotelSearchForm
          key={formKey}
          compact
          initial={{
            city: filters.city || '',
            q: filters.q || '',
            checkIn: filters.checkIn || '',
            checkOut: filters.checkOut || '',
            adults: filters.adults || '2',
            children: filters.children || '0',
            rooms: filters.rooms || '1',
          }}
        />
      </div>

      {chips.length > 0 && (
        <div className="filter-chips" aria-label="Active filters">
          {chips.map(({ key, icon: Icon, label, clear }) => (
            <button type="button" key={key} onClick={() => updateParams({ ...clear, page: '1' })} aria-label={`Remove filter ${label}`}>
              {Icon && <Icon size={13} />} {label} <X size={13} />
            </button>
          ))}
          {chips.length > 1 && <button type="button" className="clear-all" onClick={clearAll}>Clear all</button>}
        </div>
      )}

      <div className="listing-bar">
        <p className="listing-count" aria-live="polite">
          {loading
            ? 'Finding stays…'
            : <><strong>{total}</strong> {total === 1 ? 'stay' : 'stays'} to explore{nights > 0 ? ` · ${nights} night${nights > 1 ? 's' : ''}` : ''}</>}
        </p>
        <div className="sort-pills" role="group" aria-label="Sort stays">
          <span>Sort by</span>
          {SORT_OPTIONS.map((option) => (
            <button
              type="button"
              key={option.value}
              className={currentSort === option.value ? 'active' : ''}
              aria-pressed={currentSort === option.value}
              onClick={() => setSort(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="listing-results">
        {loading ? (
          <ListingSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={loadHotels} />
        ) : result.items.length ? (
          <>
            <div className="hotel-grid listing-grid">
              {result.items.map((hotel) => (
                <HotelCard key={hotel.id || hotel.slug} hotel={hotel} />
              ))}
            </div>
            <Pagination meta={result.meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState
            title="No stays found just yet"
            description={chips.length ? 'Try a different city or dates, or remove a filter to see more places.' : 'New stays are on the way. Please check back soon.'}
            action={chips.length ? <button className="huw-btn line" onClick={clearAll}>Clear all filters</button> : null}
          />
        )}
      </div>
    </section>
  );
}