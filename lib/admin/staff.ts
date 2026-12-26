import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";

import type { StaffRole } from "@/lib/admin/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Staff = {
  id: string;
  name: string;
  role: StaffRole;
  /** Has set up an authenticator app. */
  enrolled: boolean;
  /** This login has also passed the authenticator code. */
  confirmed: boolean;
};

/** The signed-in staff member, checked with the Auth server, or null. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await createSupabaseAdminClient()
    .from("staff")
    .select("name, role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not check the staff list (${error.code})`);
  if (!data) return null;

  // Read from the session token, which getUser() has just had checked
  const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const enrolled = user.factors?.some((f) => f.status === "verified") ?? false;
  return {
    id: user.id,
    name: data.name,
    role: data.role,
    enrolled,
    confirmed: enrolled && level.data?.currentLevel === "aal2",
  };
});

export type Access = "staff" | "admin" | "owner";

export const mayOpen = (role: StaffRole, access: Access) =>
  access === "staff" || role === "owner" || (access === "admin" && role === "admin");

/**
 * For every dashboard page and action. Anyone who isn't staff gets a plain
 * "not found", so the dashboard doesn't give itself away. The database
 * functions check the role again.
 */
export async function requireStaff(access: Access = "staff"): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) notFound();
  if (!staff.confirmed) redirect("/admin/code");
  if (!mayOpen(staff.role, access)) notFound();
  return staff;
}
