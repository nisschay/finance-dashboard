"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import Logo from "@/components/Logo";
import { useAuth } from "@/lib/auth-context";
import { UserRole } from "@/lib/types";

const ROLES: UserRole[] = ["viewer", "analyst", "admin"];

export default function Navbar() {
  const pathname = usePathname();
  const { session, signOut, setDemoRole } = useAuth();

  if (session.status !== "ready" || pathname === "/login" || pathname === "/demo") {
    return null;
  }

  const { user, isDemo } = session;
  const links = [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Records", href: "/records" },
    ...(user.role === "admin" ? [{ label: "Users", href: "/users" }] : []),
  ];

  return (
    <>
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-4 sm:gap-6">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold" aria-label="Finance Dashboard">
            <Logo />
            <span className="hidden md:inline">Finance Dashboard</span>
          </Link>

          <nav className="flex h-full items-center" aria-label="Main">
            {links.map(({ label, href }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex h-full items-center border-b-2 px-2 pt-0.5 sm:px-3 ${
                    isActive ? "border-income font-medium" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-3">
            {!isDemo ? (
              <span className="hidden truncate text-muted sm:inline" title={user.email}>
                {user.name} ({user.role})
              </span>
            ) : null}
            <button type="button" onClick={() => void signOut()} className="btn h-8 px-2.5 sm:px-3">
              {isDemo ? "Exit demo" : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      {isDemo ? (
        <div className="border-b border-line bg-raised">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2">
            <p className="text-muted">Sample data. Your changes stay in this tab.</p>
            <fieldset className="flex items-center gap-2">
              <legend className="sr-only">Role to view the demo as</legend>
              <span className="text-muted" aria-hidden="true">
                View as
              </span>
              <div className="flex rounded-lg border border-line bg-panel p-0.5">
                {ROLES.map((role) => (
                  <label
                    key={role}
                    className="cursor-pointer rounded-md px-2.5 py-1 capitalize text-muted hover:text-ink has-[:checked]:bg-brand has-[:checked]:font-medium has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-income"
                  >
                    <input
                      type="radio"
                      name="demo-role"
                      className="sr-only"
                      checked={user.role === role}
                      onChange={() => setDemoRole(role)}
                    />
                    {role}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>
      ) : null}
    </>
  );
}
