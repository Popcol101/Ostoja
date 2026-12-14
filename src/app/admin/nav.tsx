"use client";
import { Bug, Building2, Flower2, PhoneCall, Receipt, Scale, ShieldCheck, Star } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Ścieżki względem początku panelu – publiczny początek (ADMIN_PATH) przychodzi z układu jako `base`.
const items = [
  { sub: "", label: "Zakłady", icon: Building2, match: (p: string) => p === "" || p.startsWith("/zaklady") },
  { sub: "/zapytania", label: "Do opiekuna", icon: PhoneCall, match: (p: string) => p.startsWith("/zapytania") },
  { sub: "/odwolania", label: "Odwołania zakładów", icon: Scale, match: (p: string) => p.startsWith("/odwolania") },
  { sub: "/rozliczenia", label: "Rozliczenia", icon: Receipt, match: (p: string) => p.startsWith("/rozliczenia") },
  { sub: "/uslugodawcy", label: "Usługodawcy", icon: Flower2, match: (p: string) => p.startsWith("/uslugodawcy") },
  { sub: "/oceny", label: "Oceny", icon: Star, match: (p: string) => p.startsWith("/oceny") },
  { sub: "/rodo", label: "Wnioski RODO", icon: ShieldCheck, match: (p: string) => p.startsWith("/rodo") },
  { sub: "/bledy", label: "Błędy", icon: Bug, match: (p: string) => p.startsWith("/bledy") },
];

/** Część adresu za początkiem panelu – działa i dla adresu publicznego, i dla wewnętrznego /admin. */
function relative(path: string, base: string): string {
  for (const prefix of [base, "/admin"]) {
    if (path === prefix) return "";
    if (path.startsWith(`${prefix}/`)) return path.slice(prefix.length);
  }
  return path;
}

export function AdminNav({ base, waiting, appeals }: { base: string; waiting: number; appeals: number }) {
  const path = relative(usePathname(), base);
  return (
    <nav aria-label="Administracja" className="border-b border-line bg-card print:hidden">
      <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 lg:px-6">
        {items.map(({ sub, label, icon: Icon, match }) => {
          const active = match(path);
          const href = base + sub;
          const count = sub === "/zapytania" ? waiting : sub === "/odwolania" ? appeals : 0;
          return (
            <li key={sub}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[15px] font-semibold no-underline ${
                  active ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
                {count > 0 ? (
                  <span className="rounded-full bg-warn-ink px-2 text-[13px] text-white">
                    {count}
                    <span className="sr-only"> czeka</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
