import { requireAppShellData } from "@/lib/data/app-data";
import { AppShell } from "@/components/shell/app-shell";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const shellData = await requireAppShellData();
  return <AppShell data={shellData}>{children}</AppShell>;
}
