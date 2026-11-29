import { COMPANY } from "@/lib/constants";
import { supabaseServer } from "@/lib/supabase/server";
import { defaultCompany } from "./company";
import type { PlatformCompany, PlatformSettingsInput } from "./types";

type PlatformRow = {
  id: string;
  company_name: string;
  acronym: string;
  phone: string;
  address: string;
  tagline: string;
  currency: string;
  logo_path: string;
  password_hash: string | null;
  created_at: string;
  updated_at: string;
};

function mapCompany(row: PlatformRow | null): PlatformCompany {
  if (!row) return defaultCompany();
  return {
    name: row.company_name || COMPANY.name,
    acronym: row.acronym || COMPANY.acronym,
    phone: row.phone || COMPANY.phone,
    address: row.address ?? "",
    shortName: row.acronym || COMPANY.shortName,
    tagline: row.tagline || COMPANY.tagline,
    currency: row.currency || COMPANY.currency,
    logo: row.logo_path || COMPANY.logo,
  };
}

async function getRow(): Promise<PlatformRow | null> {
  try {
    const db = supabaseServer();
    const { data, error } = await db.from("platform_settings").select("*").limit(1).maybeSingle();
    if (error) {
      console.error("platform_settings read failed:", error.message);
      return null;
    }
    return (data as PlatformRow | null) ?? null;
  } catch (err) {
    console.error("platform_settings unavailable:", err);
    return null;
  }
}

export async function getPlatformCompany(): Promise<PlatformCompany> {
  return mapCompany(await getRow());
}

export async function getPlatformPasswordHash(): Promise<string | null> {
  const row = await getRow();
  return row?.password_hash ?? null;
}

export async function upsertPlatformCompany(
  input: PlatformSettingsInput,
): Promise<PlatformCompany> {
  const db = supabaseServer();
  const existing = await getRow();
  const payload = {
    company_name: input.name.trim() || COMPANY.name,
    acronym: input.acronym.trim() || COMPANY.acronym,
    phone: input.phone.trim(),
    address: input.address.trim(),
    tagline: input.tagline.trim(),
    currency: input.currency.trim() || COMPANY.currency,
    logo_path: input.logo.trim() || COMPANY.logo,
    updated_at: new Date().toISOString(),
  };

  if (existing) {
    const { data, error } = await db
      .from("platform_settings")
      .update(payload)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapCompany(data as PlatformRow);
  }

  const { data, error } = await db.from("platform_settings").insert(payload).select("*").single();
  if (error) throw new Error(error.message);
  return mapCompany(data as PlatformRow);
}

export async function setPlatformPasswordHash(passwordHash: string): Promise<void> {
  const db = supabaseServer();
  const existing = await getRow();
  if (!existing) {
    const company = defaultCompany();
    const { error } = await db.from("platform_settings").insert({
      company_name: company.name,
      acronym: company.acronym,
      phone: company.phone,
      address: company.address,
      tagline: company.tagline,
      currency: company.currency,
      logo_path: company.logo,
      password_hash: passwordHash,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return;
  }

  const { error } = await db
    .from("platform_settings")
    .update({
      password_hash: passwordHash,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id);
  if (error) throw new Error(error.message);
}
