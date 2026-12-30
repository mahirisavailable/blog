import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export interface VerifiedAdmin { userId: string; email: string; profile: Profile; }

export async function verifyAdmin(): Promise<VerifiedAdmin | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile || profile.role !== "admin") return null;
  return { userId: user.id, email: user.email ?? "", profile: profile as Profile };
}

export async function requireAdmin(): Promise<VerifiedAdmin> {
  const admin = await verifyAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
