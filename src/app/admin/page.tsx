import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getAdminSnapshot } from "@/lib/data-store";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  const snapshot = await getAdminSnapshot();

  return <AdminDashboardClient admin={admin} initialSnapshot={snapshot} />;
}
