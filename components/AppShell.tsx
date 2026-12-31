"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { SessionUser } from "@/lib/types";
import { AppHeading } from "./ui/AppHeading";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/customers", label: "Customers" },
  { href: "/statements", label: "Statement Analysis" },
  { href: "/assessment", label: "Credit Assessment" },
  { href: "/history", label: "Assessment History" },
  { href: "/admin", label: "Administration" },
];

interface AppShellProps {
  user: SessionUser;
  children: ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Navigate to the login page; the server will re-check the session.
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setNavOpen(true)}
          aria-label="Open navigation"
          aria-expanded={navOpen}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 7h16M4 12h16M4 17h16"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <span className="mobile-brand">UNILAG MFB</span>
      </header>

      {navOpen ? (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <aside className={`sidebar${navOpen ? " open" : ""}`}>
        <div className="sidebar-head">
          <div>
            <div className="sidebar-brand">UNILAG MFB</div>
            <div className="sidebar-caption">
              UNILAG MFB Credit Intelligence System
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>
        <div className="sidebar-user">
          <strong>{user.username}</strong> · {user.role}
        </div>
        <nav className="side-nav" aria-label="Navigation">
          <div className="nav-label">Navigation</div>
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => setNavOpen(false)}
              >
                <span className="nav-radio" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          className="btn btn-secondary sidebar-signout"
          onClick={handleSignOut}
          disabled={signingOut}
        >
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </aside>

      <div className="main-column">
        <main className="main-content">
          <AppHeading />
          {children}
        </main>
      </div>
    </div>
  );
}
