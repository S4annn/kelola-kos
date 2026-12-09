export default function Loading() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="Memuat">
      <div className="h-36 animate-pulse rounded-3xl bg-brand-50" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((k) => <div key={k} className="h-24 animate-pulse rounded-2xl bg-white" />)}</div>
      <div className="h-64 animate-pulse rounded-2xl bg-white" />
    </div>
  );
}
