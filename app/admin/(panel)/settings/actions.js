"use server";
// Settings screen. The action checks the admin session itself: a server action can be called with a direct POST.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { saveSettings } from "@/app/admin/_lib/network-admin";

export async function saveSettingsAction(_prev, formData) {
  if (!(await isAdmin())) redirect("/admin/login");
  const result = await saveSettings(formData);
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect("/admin/settings?saved=settings");
}
