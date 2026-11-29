import Link from "next/link";
import { PriceSettingsPanel } from "@/components/devis/PriceSettingsPanel";

export default function DevisSettingsPage() {
  return (
    <>
      <div className="page" style={{ paddingBottom: 0 }}>
        <p className="eyebrow">
          <Link href="/devis" className="link">
            الديفي
          </Link>{" "}
          / الأسعار
        </p>
      </div>
      <PriceSettingsPanel />
    </>
  );
}
