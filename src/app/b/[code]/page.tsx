import { BoxDetails } from "@/components/box-details";

export default async function BoxCodePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <BoxDetails code={code} />;
}
