import Link from "next/link";

export default function BookingNotFound() {
  return (
    <div className="card max-w-2xl p-6">
      <h1 className="text-[28px] font-normal leading-tight tracking-[-0.03em]">Booking not found</h1>
      <p className="mt-3">There is no booking with this PNR. Check the code and search again.</p>
      <Link href="/admin/bookings" className="btn btn-secondary mt-5">
        Search bookings
      </Link>
    </div>
  );
}
