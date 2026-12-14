import Link from "next/link";

export default function BusNotFound() {
  return (
    <div className="card max-w-2xl p-6">
      <h1 className="text-[28px] font-normal leading-tight tracking-[-0.03em]">Bus not found</h1>
      <p className="mt-3">There is no bus with this code. It may have been deleted.</p>
      <Link href="/admin/buses" className="btn btn-secondary mt-5">
        All buses
      </Link>
    </div>
  );
}
