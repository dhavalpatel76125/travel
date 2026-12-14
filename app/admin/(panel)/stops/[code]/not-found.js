import Link from "next/link";

export default function StopNotFound() {
  return (
    <div className="card max-w-2xl p-6">
      <h1 className="text-[28px] font-normal leading-tight tracking-[-0.03em]">Stop not found</h1>
      <p className="mt-3">There is no stop with this code. It may have been deleted.</p>
      <Link href="/admin/stops" className="btn btn-secondary mt-5">
        All stops
      </Link>
    </div>
  );
}
