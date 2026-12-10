"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: "◫" },
  { href: "/products", label: "Products", icon: "◇" },
  { href: "/inventory", label: "Inventory", icon: "▤" },
  { href: "/orders", label: "Orders", icon: "↗" },
];

export default function AdminShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const [logoutError, setLogoutError] = useState("");

  async function signOut() {
    setLogoutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  const current = navigation.find((item) => pathname.startsWith(item.href)) ?? navigation[0];

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <Link className="cms-brand" href="/dashboard" aria-label="MONABAH CMS overview">
          <span>MONABAH</span><small>STORE ADMIN</small>
        </Link>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="sidebar-nav" aria-label="CMS navigation">
          {navigation.map((item) => (
            <Link
              className={`sidebar-link ${pathname.startsWith(item.href) ? "is-active" : ""}`}
              href={item.href}
              key={item.href}
            >
              <span className="sidebar-link__icon" aria-hidden="true">{item.icon}</span>
              {item.label}
              {item.href === "/orders" && <span className="sidebar-link__arrow" aria-hidden="true">→</span>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="sidebar-note__dot" />
          <div><strong>Separate workspace</strong><p>Not connected to the live storefront.</p></div>
        </div>
        <div className="sidebar-bottom">
          <span className="sidebar-avatar">M</span>
          <span><strong>Store administrator</strong><small>MONABAH</small></span>
          <button type="button" className="sign-out-button" onClick={signOut} aria-label="Sign out">↗</button>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="topbar">
          <div><span className="topbar-breadcrumb">MONABAH</span><span className="topbar-divider">/</span><strong>{current.label}</strong></div>
          <span className="topbar-status"><i /> Private admin</span>
        </header>
        {logoutError && <p className="inline-error" role="alert">{logoutError}</p>}
        <main className="content-area">{children}</main>
      </div>
    </div>
  );
}
