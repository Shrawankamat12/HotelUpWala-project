export default function StarRating({ count = 0, size = 12 }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(count) || 0)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n} stars`}>
      {Array.from({ length: n }).map((_, i) => (
        <i key={i} className="fa-solid fa-star" style={{ color: '#f5a623', fontSize: `${size}px` }} />
      ))}
    </span>
  );
}
