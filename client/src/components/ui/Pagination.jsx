export default function Pagination({ meta, onPageChange }) {
  if (!meta || meta.totalPages <= 1) return null;
  const { page, totalPages, total } = meta;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mt-6 pt-4 border-t border-slate-200">
      <span className="text-sm text-slate-500">
        Page <b className="text-navy">{page}</b> of <b className="text-navy">{totalPages}</b> ({total} total)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="huw-btn line sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="huw-btn navy sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
