
export function Detail({ label, value }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '145px 1fr',
        gap: 10,
        padding: '9px 0',
        borderBottom: '1px solid #f0f3f6',
        color: '#526276',
        fontSize: 11,
      }}
    >
      <b style={{ color: '#8190a0', fontWeight: 600 }}>{label}</b>
      <span>{value}</span>
    </div>
  );
}
