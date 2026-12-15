"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
};

const iconClass = "h-4 w-4 shrink-0";

const items: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z" />
      </svg>
    ),
  },
  {
    href: "/companies",
    label: "Companies",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M3 21V5a1 1 0 0 1 1-1h8v17M7 8h1M7 12h1M7 16h1M12 9h6a1 1 0 0 1 1 1v11M16 13h1M16 17h1" />
      </svg>
    ),
  },
  {
    href: "/contacts",
    label: "Contacts",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M16 21v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1" />
        <circle cx="9" cy="7" r="3.5" />
        <path d="M22 21v-1a4 4 0 0 0-3-3.87M16 3.13a3.5 3.5 0 0 1 0 6.75" />
      </svg>
    ),
  },
  {
    href: "/deals",
    label: "Deals",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    href: "/activities",
    label: "Activities",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M9 11l2 2 4-5" />
        <path d="M20 12a8 8 0 1 1-2.34-5.66" />
        <path d="M20 4v5h-5" />
      </svg>
    ),
  },
  {
    href: "/automations",
    label: "Automations",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M13 2 4 14h7l-1 8 10-12h-7z" />
      </svg>
    ),
  },
  {
    href: "/emails",
    label: "Emails",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </svg>
    ),
  },
  {
    href: "/integrations",
    label: "Integrations",
    icon: (
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M8 3v3a2 2 0 0 1-2 2H3m5 13v-3a2 2 0 0 0-2-2H3m13 8v-3a2 2 0 0 1 2-2h3M16 3v3a2 2 0 0 0 2 2h3" />
      </svg>
    ),
  },
];

function initial(name: string, email: string) {
  const source = (name || email || "U").trim();
  return source.charAt(0).toUpperCase();
}

export default function AppShell({
  children,
  email,
  name,
}: {
  children: React.ReactNode;
  email: string;
  name: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("crm:sidebar-collapsed") === "1";
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmSignOut(false);
      }
      if (addRef.current && !addRef.current.contains(e.target as Node)) {
        setAddOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const title = useMemo(() => {
    const match = items.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    );
    return match?.label ?? "CRM";
  }, [pathname]);

  const newActions = [
    { href: "/companies?new=1", label: "Company" },
    { href: "/contacts?new=1", label: "Contact" },
    { href: "/deals?new=1", label: "Deal" },
    { href: "/activities?new=1", label: "Activity" },
  ];

  function toggleCollapsed() {
    setCollapsed((v) => {
      const next = !v;
      window.localStorage.setItem("crm:sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // keep remembered accounts list, but mark session ended
    window.sessionStorage.removeItem("crm:active");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-[#fafafa] text-[#171717]">
      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-[#eaeaea] bg-white transition-[width] duration-200 ${
          collapsed ? "w-[72px]" : "w-[240px]"
        }`}
      >
        <div className={`flex h-14 items-center border-b border-[#eaeaea] ${collapsed ? "justify-center px-2" : "justify-between px-3"}`}>
          <Link href="/dashboard" className="group flex items-center gap-2 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-black text-sm font-semibold text-white transition-transform duration-150 group-hover:scale-[1.03]">
              C
            </div>
            {!collapsed ? (
              <span className="truncate text-sm font-semibold tracking-tight">CRM</span>
            ) : null}
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#666] transition hover:bg-[#f5f5f5] hover:text-[#171717]"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
          {collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="mb-2 flex w-full items-center justify-center rounded-md px-2.5 py-2 text-[#666] transition hover:bg-[#f5f5f5] hover:text-[#171717]"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          ) : null}
          {items.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-label={item.label}
                className={`group flex items-center rounded-md py-2 text-[13px] font-medium transition-all duration-150 ${
                  collapsed ? "justify-center px-0" : "gap-3 px-2.5"
                } ${
                  active
                    ? "bg-[#f5f5f5] text-[#171717]"
                    : "text-[#666] hover:bg-[#f5f5f5] hover:text-[#171717]"
                }`}
              >
                <span className={`transition-transform duration-150 ${active ? "" : "group-hover:translate-x-[1px]"}`}>
                  {item.icon}
                </span>
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#eaeaea] p-2">
          <div
            className={`flex items-center rounded-md px-2 py-2 text-[12px] text-[#666] transition hover:bg-[#fafafa] ${
              collapsed ? "justify-center" : "gap-2"
            }`}
            title={email}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f5f5f5] text-[10px] font-semibold text-[#444] ring-1 ring-[#eaeaea]">
              {initial(name, email)}
            </div>
            {!collapsed ? <span className="truncate">{email}</span> : null}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#eaeaea] bg-white/90 px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <h1 className="text-[14px] font-medium text-[#171717]">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative" ref={addRef}>
              <button
                type="button"
                onClick={() => { setAddOpen((v) => !v); setMenuOpen(false); }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#eaeaea] bg-white px-3 text-[13px] font-medium text-[#171717] hover:bg-[#fafafa]"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 5v14M5 12h14"/></svg>
                Add
              </button>
              {addOpen ? (
                <div className="absolute right-0 mt-2 w-44 rounded-lg border border-[#eaeaea] bg-white py-1 shadow-[0_8px_30px_rgba(0,0,0,0.08)]">
                  {newActions.map((a) => (
                    <Link
                      key={a.href}
                      href={a.href}
                      onClick={() => setAddOpen(false)}
                      className="block px-4 py-2 text-[13px] text-[#444] hover:bg-[#fafafa]"
                    >
                      {a.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setConfirmSignOut(false);
                  setAddOpen(false);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#eaeaea] bg-[#fafafa] text-xs font-semibold text-[#444] hover:border-[#999]"
                aria-label="Open account menu"
              >
                {initial(name, email)}
              </button>
              {menuOpen ? (
                <div className="absolute right-0 mt-2 w-64 rounded-lg border border-[#eaeaea] bg-white py-1 shadow-[0_8px_30px_rgba(0,0,0,0.08)]">
                  <div className="border-b border-[#eaeaea] px-4 py-3">
                    <p className="truncate text-sm font-medium text-[#171717]">
                      {name || "Account"}
                    </p>
                    <p className="truncate text-xs text-[#666]">{email}</p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/integrations"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2 text-[13px] text-[#444] hover:bg-[#fafafa]"
                    >
                      Integrations
                    </Link>
                    <Link
                      href="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2 text-[13px] text-[#444] hover:bg-[#fafafa]"
                    >
                      Dashboard
                    </Link>
                  </div>
                  <div className="border-t border-[#eaeaea] py-1">
                    {!confirmSignOut ? (
                      <button
                        type="button"
                        onClick={() => setConfirmSignOut(true)}
                        className="block w-full px-4 py-2 text-left text-[13px] text-[#444] hover:bg-[#fafafa]"
                      >
                        Sign out
                      </button>
                    ) : (
                      <div className="px-4 py-2">
                        <p className="mb-2 text-xs text-[#666]">Sign out of this account?</p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void signOut()}
                            className="rounded-md bg-[#171717] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-black"
                          >
                            Sign out
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmSignOut(false)}
                            className="rounded-md border border-[#eaeaea] px-2.5 py-1.5 text-xs font-medium text-[#444] hover:bg-[#fafafa]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
