import { X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { extractError } from '../../utils/format.js';
import { publicApi } from '../../services/publicService.js';
import HotelCard from '../../components/ui/HotelCard.jsx';
import HotelSearchForm from '../../components/ui/HotelSearchForm.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';
import { sanitizeHotelSearchParams } from '../utils/hotelSearchParams.js';

export default function HotelsPage() {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ items: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [propertyTypes, setPropertyTypes] = useState([]);
  const [propertyTypesError, setPropertyTypesError] = useState('');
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
    let active = true;
    publicApi.categories()
      .then((categories) => {
        if (!active) return;
        setPropertyTypesError('');
        const values = new Map();
        (Array.isArray(categories) ? categories : [])
          .filter((category) => category.match?.field === 'propertyType' && category.match.value)
          .forEach((category) => values.set(category.match.value, category.name));
        setPropertyTypes(Array.from(values, ([value, label]) => ({ value, label })));
      })
      .catch((categoryError) => {
        if (active) {
          setPropertyTypes([]);
          setPropertyTypesError(extractError(categoryError, 'Property type filters are currently unavailable.'));
        }
      });
    return () => { active = false; };
  }, []);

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
  const setSort = (sort) => updateParams({ sort, page: '1' });
  const setPropertyType = (propertyType) => updateParams({ propertyType, page: '1' });
  const clearFilters = () => updateParams({ propertyType: '', page: '1' });

  return (
    <section className="page-section wrap listing-page">
      <div className="listing-top">
        <div>
          <span className="eyebrow">Find your next stay</span>
          <h1>
            {filters.city
              ? `Stays in ${filters.city.replace(/-/g, ' ')}`
              : 'A place for your next chapter.'}
          </h1>
          <p>Browse stays from our hotel partners and find the one that feels right.</p>
        </div>
      </div>
      <div className="listing-search">
        <HotelSearchForm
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
      <div className="listing-controls">
        <label className="property-type-control">
          Property type
          <select
            value={filters.propertyType || ''}
            onChange={(event) => setPropertyType(event.target.value)}
          >
            <option value="">All property types</option>
            {filters.propertyType && !propertyTypes.some((type) => type.value === filters.propertyType) && <option value={filters.propertyType}>{filters.propertyType} (selected)</option>}
            {propertyTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
          {propertyTypesError && <small className="property-type-error" role="status">{propertyTypesError}</small>}
        </label>
        <label className="sort-control">
          Sort by
          <select
            value={filters.sort || 'recommended'}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="recommended">Recommended</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="rating">Guest rating</option>
            <option value="reviews">Most reviewed</option>
            <option value="newest">Newest</option>
          </select>
        </label>
      </div>
      {filters.propertyType && (
        <div className="filter-chips">
          <button type="button" onClick={() => setPropertyType('')}>
            Property type: {filters.propertyType} <X size={13} />
          </button>
        </div>
      )}
      <div className="listing-results">
        <div className="results-toolbar">
          <span>
            {loading
              ? 'Finding stays…'
              : `${result.meta?.total ?? result.items.length} ${result.meta?.total === 1 ? 'stay' : 'stays'} to explore`}
          </span>
        </div>
        {loading ? (
          <PageLoader message="Looking for lovely places to stay..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadHotels} />
        ) : result.items.length ? (
          <>
            <div className="hotel-grid">
              {result.items.map((hotel) => (
                <HotelCard key={hotel.id || hotel.slug} hotel={hotel} />
              ))}
            </div>
            <Pagination meta={result.meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState
            title="No stays found just yet"
            description="Try a different city or clear the property type to see more places."
            action={filters.propertyType ? (
              <button className="huw-btn line" onClick={clearFilters}>Clear property type</button>
            ) : null}
          />
        )}
      </div>
    </section>
  );
}
