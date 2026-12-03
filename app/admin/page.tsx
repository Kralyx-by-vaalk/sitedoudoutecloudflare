import type { Metadata } from "next";
import AdminApp from "@/components/admin/AdminApp";
import AdminLogin from "@/components/admin/AdminLogin";
import { isAdmin } from "@/lib/admin-auth";
import { getBooklet, getItems, getSettings, getShipping } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

export default async function Page() {
  if (!(await isAdmin())) return <AdminLogin />;
  return <AdminApp initial={await getItems()} shipping={await getShipping()} settings={await getSettings()} booklet={await getBooklet()} />;
}
