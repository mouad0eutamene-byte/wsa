import { Suspense } from "react";
import { DevisWorkspace } from "@/components/devis/DevisWorkspace";

async function DevisPageInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DevisWorkspace quoteId={id} />;
}

export default function DevisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="muted">جاري التحميل…</p>}>
      <DevisPageInner params={params} />
    </Suspense>
  );
}
