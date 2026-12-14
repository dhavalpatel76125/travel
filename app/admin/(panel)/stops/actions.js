"use server";
// Stop screens. Each action checks the admin session itself: a server action can be called with a direct POST.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { deleteStop, saveStop } from "@/app/admin/_lib/network-admin";

export async function saveStopAction(_prev, formData) {
  if (!(await isAdmin())) redirect("/admin/login");
  const result = await saveStop(formData);
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`/admin/stops?saved=${encodeURIComponent(result.code)}`);
}

export async function deleteStopAction(_prev, formData) {
  if (!(await isAdmin())) redirect("/admin/login");
  const result = await deleteStop(formData.get("code"));
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`/admin/stops?deleted=${encodeURIComponent(result.code)}`);
}
