"use client";

import Image from "next/image";
import { useCompany } from "@/context/CompanyContext";
import { defaultCompany } from "@/lib/platform/company";

type Props = {
  size?: "sm" | "md" | "lg";
  className?: string;
};

const SIZES = {
  sm: 40,
  md: 72,
  lg: 220,
} as const;

export function BrandLogo({ size = "md", className = "" }: Props) {
  const { company } = useCompany();
  const brand = company ?? defaultCompany();
  const px = SIZES[size];
  const external = brand.logo.startsWith("http://") || brand.logo.startsWith("https://");

  if (external) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={brand.logo}
        alt={`${brand.acronym} — ${brand.name}`}
        width={px}
        height={px}
        className={`brand-logo brand-logo--${size} ${className}`.trim()}
      />
    );
  }

  return (
    <Image
      src={brand.logo}
      alt={`${brand.acronym} — ${brand.name}`}
      width={px}
      height={px}
      className={`brand-logo brand-logo--${size} ${className}`.trim()}
      priority={size !== "sm"}
    />
  );
}
