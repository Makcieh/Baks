"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { BoxForm } from "@/components/box-form";
import { BackLink } from "@/components/ui";
import { useInventory } from "@/components/inventory-provider";
import { boxHref } from "@/lib/inventory";

export default function NewBoxPage() {
  const params = useSearchParams();
  const router = useRouter();
  const data = useInventory();
  const pin = data.pinById.get(params.get("pin") ?? "");
  const room = data.roomById.get(pin?.room_id ?? params.get("room") ?? "");
  return (
    <div className="mx-auto max-w-xl py-2">
      <BackLink href="/">My boxes</BackLink>
      <div className="card-elevated p-5 sm:p-8">
        <h1 className="page-title mb-6">New box</h1>
        <BoxForm key={params.toString()} roomId={room?.id} pinId={pin?.id}
          onSave={box => router.replace(boxHref(box))} />
      </div>
    </div>
  );
}
