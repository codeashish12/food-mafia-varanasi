import React from "react";
import type { Metadata } from "next";
import { OrderTrackerClient } from "@/components/track/OrderTrackerClient";

export const metadata: Metadata = {
  title: "Track Your Order",
  description:
    "Track live Food Mafia order preparation, delivery progress, and download invoices.",
  alternates: { canonical: "/track" },
};

export default function TrackOrderPage() {
  return <OrderTrackerClient initialOrder={null} />;
}
