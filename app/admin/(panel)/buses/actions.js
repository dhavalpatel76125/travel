"use server";
// Bus screens. Each action checks the admin session itself: a server action can be called with a direct POST.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { deleteBus, saveBus } from "@/app/admin/_lib/network-admin";

export async function saveBusAction(_prev, formData) {
  if (!(await isAdmin())) redirect("/admin/login");
  const result = await saveBus(formData);
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`/admin/buses?saved=${encodeURIComponent(result.code)}`);
}

export async function deleteBusAction(_prev, formData) {
  if (!(await isAdmin())) redirect("/admin/login");
  const result = await deleteBus(formData.get("code"));
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`/admin/buses?deleted=${encodeURIComponent(result.code)}`);
}
