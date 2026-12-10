import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MONABAH CMS",
    template: "%s | MONABAH CMS",
  },
  description: "Private MONABAH product, inventory, and order administration.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
