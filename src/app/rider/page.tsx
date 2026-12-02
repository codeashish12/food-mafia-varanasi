import React from "react";
import { getAuthenticatedRider } from "@/lib/auth";
import { RiderPanelClient } from "@/components/rider/RiderPanelClient";

export const dynamic = "force-dynamic";

export default async function RiderPage() {
  const rider = await getAuthenticatedRider();
  return <RiderPanelClient initialRider={rider} />;
}
