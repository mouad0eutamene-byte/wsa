import { COMPANY } from "@/lib/constants";
import type { PlatformCompany } from "./types";

export function defaultCompany(): PlatformCompany {
  return {
    name: COMPANY.name,
    acronym: COMPANY.acronym,
    phone: COMPANY.phone,
    address: "",
    shortName: COMPANY.shortName,
    tagline: COMPANY.tagline,
    currency: COMPANY.currency,
    logo: COMPANY.logo,
  };
}

let activeCompany: PlatformCompany = defaultCompany();

export function getCompany(): PlatformCompany {
  return activeCompany;
}

export function setCompany(company: PlatformCompany) {
  activeCompany = {
    ...company,
    shortName: company.acronym || company.shortName || COMPANY.shortName,
  };
}
