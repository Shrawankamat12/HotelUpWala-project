export default function EmptyState({ icon = 'fa-hotel', title = 'Nothing found', description, action }) {
  return (
    <div className="huw-card p-10 text-center">
      <i className={`fa-solid ${icon} text-4xl text-brand mb-3`} />
      <h3 className="text-xl font-bold text-navy">{title}</h3>
      {description && <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
