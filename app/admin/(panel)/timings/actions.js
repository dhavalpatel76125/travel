"use server";
// Timing screens. Each action checks the admin session itself: a server action can be called with a direct POST.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { deleteTiming, saveTiming } from "@/app/admin/_lib/network-admin";

export async function saveTimingAction(_prev, formData) {
  if (!(await isAdmin())) redirect("/admin/login");
  const result = await saveTiming(formData);
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`/admin/timings?saved=${encodeURIComponent(result.code)}`);
}

export async function deleteTimingAction(_prev, formData) {
  if (!(await isAdmin())) redirect("/admin/login");
  const result = await deleteTiming(formData.get("code"));
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`/admin/timings?deleted=${encodeURIComponent(result.code)}`);
}
