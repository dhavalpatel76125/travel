import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { login } from "@/app/admin/_lib/actions";
import { LoginForm } from "@/components/admin/login-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin login", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  if (await isAdmin()) redirect("/admin");
  const configured = Boolean(process.env.ADMIN_PASSWORD);

  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <div className="w-full max-w-[400px]">
        <p className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-sm bg-action text-[15px] font-semibold tracking-tight text-action-ink"
          >
            LD
          </span>
          <span className="text-[17px] font-medium tracking-[-0.01em]">L D Tours &amp; Travels</span>
        </p>
        <div className="card mt-6 p-6 sm:p-8">
          <h1 className="text-[28px] font-normal leading-tight tracking-[-0.03em]">Admin login</h1>
          {configured ? (
            <LoginForm action={login} />
          ) : (
            <p className="mt-4 rounded-sm bg-warn-soft px-4 py-3 text-warn" role="status">
              Set ADMIN_PASSWORD in .env.local to use the admin panel.
            </p>
          )}
        </div>
        <p className="mt-6 text-center text-[14px]">
          <Link href="/" className="link">
            Back to the website
          </Link>
        </p>
      </div>
    </main>
  );
}
