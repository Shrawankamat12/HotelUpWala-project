
export function CustomerFrame({
  eyebrow = "Your HotelUpWala",
  title,
  description,
  actions,
  children,
}) {
  return (
    <section className="page-section wrap customer-page">
      <header className="customer-heading">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="customer-heading-actions">{actions}</div>}
      </header>
      {children}
    </section>
  );
}
