"use client";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { PartyProfile } from "@/components/masters/PartyProfile";

export default function PartyProfilePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Suspense>
      <PartyProfile key={id} id={id} />
    </Suspense>
  );
}
