import Link from "next/link";

export default function TimingNotFound() {
  return (
    <div className="card max-w-2xl p-6">
      <h1 className="text-[28px] font-normal leading-tight tracking-[-0.03em]">Timing not found</h1>
      <p className="mt-3">There is no timing with this code. It may have been deleted.</p>
      <Link href="/admin/timings" className="btn btn-secondary mt-5">
        All timings
      </Link>
    </div>
  );
}
