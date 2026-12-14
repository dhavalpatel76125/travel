"use server";
// Server actions for the admin panel. Each one checks the admin session itself:
// layouts do not protect actions, which can be called with a direct POST.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { endAdminSession, isAdmin, passwordMatches, startAdminSession } from "@/lib/admin-auth";
import { cancelBooking, db, getBooking, isDbConfigured } from "@/lib/db";
import { EXPENSE_CATEGORIES } from "@/lib/config";
import { getNetwork } from "@/lib/network";
import { formatDate, isISODate, todayIST, addDays } from "@/lib/trips";
import { inr } from "./format";

async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

// ---------- session ----------

export async function login(_prev, formData) {
  if (!process.env.ADMIN_PASSWORD) {
    return { error: "Set ADMIN_PASSWORD in .env.local to use the admin panel." };
  }
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: "Enter the password" };
  if (!passwordMatches(password)) {
    await new Promise((r) => setTimeout(r, 700)); // slows down password guessing
    return { error: "That password is not right. Check it and try again." };
  }
  await startAdminSession();
  redirect("/admin");
}

export async function logout() {
  await endAdminSession();
  redirect("/admin/login");
}

// ---------- bookings ----------

export async function cancelBookingAction(_prev, formData) {
  await requireAdmin();
  if (!isDbConfigured()) return { error: "The database is not set up." };

  const pnr = String(formData.get("pnr") ?? "").toUpperCase();
  const raw = String(formData.get("refund") ?? "").replace(/[\s,₹]/g, "");
  const booking = await getBooking(pnr);
  if (!booking) return { error: "This booking was not found." };
  if (booking.status !== "confirmed") return { error: "Only a confirmed booking can be cancelled." };

  if (!/^\d+$/.test(raw)) return { fieldError: "Enter the refund in whole rupees, 0 or more", refund: raw };
  const refund = Number(raw);
  if (refund > booking.amount) {
    return { fieldError: `The refund cannot be more than the amount paid, ${inr(booking.amount)}`, refund: raw };
  }

  const result = await cancelBooking(pnr, refund);
  if (result !== "cancelled") return { error: "This booking can no longer be cancelled." };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

// ---------- expenses ----------

export async function addExpense(_prev, formData) {
  await requireAdmin();
  const values = {
    spent_on: String(formData.get("spent_on") ?? "").trim(),
    bus_code: String(formData.get("bus_code") ?? ""),
    category: String(formData.get("category") ?? ""),
    amount: String(formData.get("amount") ?? "").trim(),
    note: String(formData.get("note") ?? "").trim(),
  };
  if (!isDbConfigured()) return { values, error: "The database is not set up." };

  const errors = {};
  const today = todayIST();
  if (!isISODate(values.spent_on)) errors.spent_on = "Choose the date of the expense";
  else if (values.spent_on > addDays(today, 31)) errors.spent_on = "The date cannot be more than a month ahead";
  const net = await getNetwork();
  if (values.bus_code && !net.buses.some((b) => b.code === values.bus_code)) errors.bus_code = "Choose a coach or Office";
  if (!EXPENSE_CATEGORIES.includes(values.category)) errors.category = "Choose a category";
  const amountDigits = values.amount.replace(/[\s,₹]/g, "");
  if (!/^\d+$/.test(amountDigits) || Number(amountDigits) <= 0) {
    errors.amount = "Enter the amount in whole rupees, more than 0";
  } else if (Number(amountDigits) > 10000000) {
    errors.amount = "Enter an amount up to ₹1,00,00,000";
  }
  if (values.note.length > 200) errors.note = "Keep the note to 200 characters or fewer";
  if (Object.keys(errors).length) return { values, errors };

  const amount = Number(amountDigits);
  const { error } = await db()
    .from("expenses")
    .insert({
      spent_on: values.spent_on,
      bus_code: values.bus_code || null,
      category: values.category,
      amount,
      note: values.note || null,
    });
  if (error) return { values, error: `The expense was not saved: ${error.message}` };

  revalidatePath("/admin", "layout");
  return {
    ok: true,
    message: `Added ${inr(amount)} for ${values.category} on ${formatDate(values.spent_on, { day: "numeric", month: "short", year: "numeric" })}.`,
    // Keep the date and coach for the next entry; clear the rest.
    values: { spent_on: values.spent_on, bus_code: values.bus_code, category: "", amount: "", note: "" },
  };
}

export async function deleteExpense(formData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0 || !isDbConfigured()) return;
  const { error } = await db().from("expenses").delete().eq("id", id);
  if (error) throw new Error(`The expense was not deleted: ${error.message}`);
  revalidatePath("/admin", "layout");
}
