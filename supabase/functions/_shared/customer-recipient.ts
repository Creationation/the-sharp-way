// Customer emails (confirmation, reminder, update, cancellation) go to the customer only.
// Barbers, staff, admins and the salon mailbox are never a recipient: a booking that staff
// placed for a walk-in is stored under the staff account, so it has no customer email.

export const SALON_ADDRESSES = ["hello@sitdownvienna.app"];

export interface StaffDirectory {
  ids: Set<string>;
  emails: Set<string>;
}

const norm = (e: string | null | undefined) => (e || "").trim().toLowerCase();

/** The address a customer email may go to, or null when no email must be sent. */
export function customerRecipient(
  email: string | null | undefined,
  bookingUserId: string | null | undefined,
  staff: StaffDirectory,
): string | null {
  const e = norm(email);
  if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return null;
  if (bookingUserId && staff.ids.has(bookingUserId)) return null;
  if (staff.emails.has(e) || SALON_ADDRESSES.includes(e)) return null;
  return (email as string).trim();
}

/** Every admin account (master and level 2) with its email addresses. */
// deno-lint-ignore no-explicit-any
export async function loadStaff(sb: any): Promise<StaffDirectory> {
  const [roles, levels] = await Promise.all([
    sb.from("user_roles").select("user_id").eq("role", "admin"),
    sb.from("admin_levels").select("user_id"),
  ]);
  if (roles.error) throw roles.error;
  if (levels.error) throw levels.error;
  const ids = new Set<string>([
    ...(roles.data || []).map((r: { user_id: string }) => r.user_id),
    ...(levels.data || []).map((r: { user_id: string }) => r.user_id),
  ]);
  const emails = new Set<string>();
  if (ids.size > 0) {
    const { data, error } = await sb.from("profiles").select("email").in("user_id", [...ids]);
    if (error) throw error;
    for (const p of data || []) if (norm(p.email)) emails.add(norm(p.email));
  }
  return { ids, emails };
}
