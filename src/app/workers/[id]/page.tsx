import { WorkerProfile } from "@/components/workers/WorkerProfile";

export default async function WorkerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <WorkerProfile id={id} />;
}
