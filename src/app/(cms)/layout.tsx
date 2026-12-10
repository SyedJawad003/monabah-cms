import { redirect } from "next/navigation";
import AdminShell from "@/components/admin-shell";
import { isAuthenticated } from "@/lib/session";

export default async function CmsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!(await isAuthenticated())) redirect("/login");
  return <AdminShell>{children}</AdminShell>;
}
