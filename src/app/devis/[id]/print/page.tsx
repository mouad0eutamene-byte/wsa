import { QuotePrintView } from "@/components/devis/QuotePrintView";

export default async function QuotePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <QuotePrintView id={id} />;
}
