export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex animate-pulse flex-col gap-4">
      <div className="h-9 w-64 max-w-full rounded-lg bg-[#e4e2ef]" />
      <div className="h-5 w-96 max-w-full rounded bg-[#e4e2ef]" />
      <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-40 rounded-2xl bg-[#e4e2ef]" />)}
      </div>
    </div>
  );
}
