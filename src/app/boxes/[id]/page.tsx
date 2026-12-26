import { BoxDetails } from "@/components/box-details";

export default async function BoxPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BoxDetails id={id} />;
}
