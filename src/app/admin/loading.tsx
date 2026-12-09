export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex animate-pulse flex-col gap-4">
      <div className="h-9 w-64 max-w-full rounded-lg bg-[#e4e2ef]" />
      {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-[#e4e2ef]" />)}
    </div>
  );
}
