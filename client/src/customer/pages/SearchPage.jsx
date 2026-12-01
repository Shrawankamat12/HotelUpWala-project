import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PROPERTY_TYPES } from "../../utils/constants.js";
import { extractError } from "../../utils/format.js";
import { publicApi } from "../../services/publicService.js";
import HotelCard from "../../components/ui/HotelCard.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Pagination from "../../components/ui/Pagination.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";

const queryKeys = [
  "city",
  "q",
  "checkIn",
  "checkOut",
  "adults",
  "children",
  "rooms",
  "minPrice",
  "maxPrice",
  "stars",
  "propertyType",
  "amenities",
  "minRating",
  "freeCancellation",
  "coupleFriendly",
  "category",
  "sort",
  "page",
  "limit",
];

function SearchFilters({ params, setParams, amenities }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(params.entries()),
  );
  useEffect(() => setValues(Object.fromEntries(params.entries())), [params]);
  const set = (key, value) =>
    setValues((current) => ({ ...current, [key]: value }));
  const toggleCsv = (key, value) => {
    const list = (values[key] || "").split(",").filter(Boolean);
    set(
      key,
      list.includes(value)
        ? list.filter((item) => item !== value).join(",")
        : [...list, value].join(","),
    );
  };
  const apply = (event) => {
    event.preventDefault();
    const next = new URLSearchParams();
    queryKeys.forEach((key) => {
      if (key === "page") next.set(key, "1");
      else if (values[key]) next.set(key, values[key]);
    });
    setParams(next);
  };
  const clear = () => {
    const next = new URLSearchParams();
    [
      "city",
      "q",
      "checkIn",
      "checkOut",
      "adults",
      "children",
      "rooms",
      "sort",
      "limit",
    ].forEach((key) => {
      if (params.get(key)) next.set(key, params.get(key));
    });
    next.set("page", "1");
    setParams(next);
  };
  const selected = (key, value) =>
    (values[key] || "").split(",").includes(String(value));

  return (
    <form className="filter-panel" onSubmit={apply}>
      <div className="filter-heading">
        <h2>
          <SlidersHorizontal size={17} /> Refine your search
        </h2>
        <button type="button" className="text-button" onClick={clear}>
          Clear
        </button>
      </div>
      <label className="filter-label">
        Name or keyword
        <span className="filter-search">
          <Search size={16} />
          <input
            value={values.q || ""}
            onChange={(e) => set("q", e.target.value)}
            placeholder="Try a hotel name"
          />
        </span>
      </label>
      <div className="filter-group">
        <h3>Price per night</h3>
        <div className="filter-price-row">
          <label>
            <span className="sr-only">Minimum price</span>
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              value={values.minPrice || ""}
              onChange={(e) => set("minPrice", e.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Maximum price</span>
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={values.maxPrice || ""}
              onChange={(e) => set("maxPrice", e.target.value)}
            />
          </label>
        </div>
      </div>
      <div className="filter-group">
        <h3>Star rating</h3>
        {[5, 4, 3, 2, 1].map((n) => (
          <label className="check-row" key={n}>
            <input
              type="checkbox"
              checked={selected("stars", n)}
              onChange={() => toggleCsv("stars", n)}
            />
            <span>
              {n} star{n > 1 ? "s" : ""}
            </span>
          </label>
        ))}
      </div>
      <div className="filter-group">
        <h3>Property type</h3>
        {PROPERTY_TYPES.map((type) => (
          <label className="check-row" key={type}>
            <input
              type="checkbox"
              checked={selected("propertyType", type)}
              onChange={() => toggleCsv("propertyType", type)}
            />
            <span>{type}</span>
          </label>
        ))}
      </div>
      {amenities.length > 0 && (
        <div className="filter-group">
          <h3>Amenities</h3>
          {amenities.map((amenity) => (
            <label className="check-row" key={amenity.slug}>
              <input
                type="checkbox"
                checked={selected("amenities", amenity.slug)}
                onChange={() => toggleCsv("amenities", amenity.slug)}
              />
              <span>{amenity.name}</span>
            </label>
          ))}
        </div>
      )}
      <div className="filter-group">
        <h3>More to love</h3>
        <label className="check-row">
          <input
            type="checkbox"
            checked={values.freeCancellation === "true"}
            onChange={(e) =>
              set("freeCancellation", e.target.checked ? "true" : "")
            }
          />
          <span>Free cancellation</span>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={values.coupleFriendly === "true"}
            onChange={(e) =>
              set("coupleFriendly", e.target.checked ? "true" : "")
            }
          />
          <span>Couple friendly</span>
        </label>
      </div>
      <button className="huw-btn filter-apply" type="submit">
        <Filter size={16} /> Apply filters
      </button>
    </form>
  );
}

export default function HotelsPage() {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ items: [], meta: null });
  const [amenities, setAmenities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const queryString = params.toString();
  const filters = useMemo(
    () => Object.fromEntries(new URLSearchParams(queryString).entries()),
    [queryString],
  );

  const loadHotels = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const requestParams = Object.fromEntries(
        new URLSearchParams(queryString).entries(),
      );
      const response = await publicApi.searchHotels(requestParams);
      setResult({ items: response.data || [], meta: response.meta || null });
    } catch (err) {
      setError(extractError(err, "We could not find stays for this search."));
      setResult({ items: [], meta: null });
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    loadHotels();
  }, [loadHotels]);
  useEffect(() => {
    publicApi
      .amenities()
      .then((items) =>
        setAmenities(
          Array.isArray(items) ? items.filter((item) => item.filterable) : [],
        ),
      )
      .catch(() => {});
  }, []);

  const setPage = (page) => {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    setParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const setSort = (sort) => {
    const next = new URLSearchParams(params);
    next.set("sort", sort);
    next.set("page", "1");
    setParams(next);
  };
  const activeFilters = [
    "minPrice",
    "maxPrice",
    "stars",
    "propertyType",
    "amenities",
    "minRating",
    "freeCancellation",
    "coupleFriendly",
    "category",
  ].filter((key) => params.has(key));

  return (
    <section className="page-section wrap listing-page">
      <div className="listing-top">
        <div>
          <span className="eyebrow">Find your next stay</span>
          <h1>
            {filters.city
              ? `Stays in ${filters.city.replace(/-/g, " ")}`
              : "A place for your next chapter."}
          </h1>
          <p>
            Browse stays from our hotel partners and find the one that feels
            right.
          </p>
        </div>
        <label className="sort-control">
          Sort by
          <select
            value={filters.sort || "recommended"}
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
      {!!activeFilters.length && (
        <div className="filter-chips">
          {activeFilters.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete(key);
                next.set("page", "1");
                setParams(next);
              }}
            >
              {key === "freeCancellation"
                ? "Free cancellation"
                : key === "coupleFriendly"
                  ? "Couple friendly"
                  : `${key}: ${params.get(key)}`}{" "}
              <X size={13} />
            </button>
          ))}
        </div>
      )}
      <div className="listing-layout">
        <aside
          className={`filter-sidebar ${filtersOpen ? "filter-sidebar-open" : ""}`}
        >
          <button
            type="button"
            className="filter-close"
            onClick={() => setFiltersOpen(false)}
          >
            <X size={18} /> Close filters
          </button>
          <SearchFilters
            params={params}
            setParams={setParams}
            amenities={amenities}
          />
        </aside>
        {filtersOpen && (
          <button
            className="filter-backdrop"
            aria-label="Close filters"
            onClick={() => setFiltersOpen(false)}
          />
        )}
        <div className="listing-results">
          <div className="results-toolbar">
            <span>
              {loading
                ? "Finding stays…"
                : `${result.meta?.total ?? result.items.length} ${result.meta?.total === 1 ? "stay" : "stays"} to explore`}
            </span>
            <button
              type="button"
              className="huw-btn line sm mobile-filter-toggle"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal size={15} /> Filters
            </button>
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
              description="Try a different city or clear a few filters to see more places."
              action={
                <button
                  className="huw-btn line"
                  onClick={() => {
                    const next = new URLSearchParams();
                    if (filters.city) next.set("city", filters.city);
                    if (filters.q) next.set("q", filters.q);
                    next.set("page", "1");
                    setParams(next);
                  }}
                >
                  Clear filters
                </button>
              }
            />
          )}
        </div>
      </div>
    </section>
  );
}
