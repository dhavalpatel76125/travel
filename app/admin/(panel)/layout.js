import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { logout } from "@/app/admin/_lib/actions";
import { AdminBrand } from "@/components/admin/brand";
import { AdminMobileMenu, AdminNav } from "@/components/admin/admin-nav";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

function LogoutForm() {
  return (
    <form action={logout}>
      <button type="submit" className="btn btn-secondary w-full">
        Log out
      </button>
    </form>
  );
}

export default async function PanelLayout({ children }) {
  if (!(await isAdmin())) redirect("/admin/login");

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-paper focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-paper lg:flex">
        <div className="border-b border-line px-5 py-5">
          <AdminBrand />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <AdminNav />
        </div>
        <div className="border-t border-line p-4">
          <LogoutForm />
        </div>
      </aside>

      <header className="no-print sticky top-0 z-30 border-b border-line bg-bg lg:hidden">
        <div className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8">
          <AdminBrand />
          <AdminMobileMenu footer={<LogoutForm />} />
        </div>
      </header>

      <main id="admin-main" className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
