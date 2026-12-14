// Panel administratora Ostoi ma w aplikacji folder /admin, ale publicznie działa pod nieoczywistym adresem
// z ADMIN_PATH (np. /zaplecze-k7m2q9). Middleware przepisuje ten adres na /admin, a bezpośrednie /admin zwraca 404.
// Bez ADMIN_PATH panel zostaje pod /admin (lokalnie). Adres to nie zabezpieczenie – dostęp i tak sprawdza
// requireAdmin() i assert_platform_admin() w bazie – ale nie podpowiada nikomu, gdzie szukać.
export const ADMIN_INTERNAL = "/admin";

type Env = Record<string, string | undefined>;

// Zarezerwowane początki adresów aplikacji – panel administratora nie może się pod nie podszyć.
const RESERVED = /^\/(admin|api|panel|uslugi|logowanie|zaproszenie|_next|brand|r|groby|usluga|pamiec|klepsydra|oferty|zapytanie|ostatnia-wola|misja)(-|$)/;

export function adminBase(env: Env = process.env): string {
  const v = env.ADMIN_PATH?.trim().replace(/\/+$/, "");
  if (v && /^\/[a-z0-9][a-z0-9-]{5,62}$/.test(v) && !RESERVED.test(v)) return v;
  return ADMIN_INTERNAL;
}

/** Adres wewnętrzny (/admin/...) → adres, który widzi przeglądarka. Inne adresy bez zmian. */
export function adminHref(path: string, env: Env = process.env): string {
  if (path !== ADMIN_INTERNAL && !/^\/admin[/?#]/.test(path)) return path;
  return adminBase(env) + path.slice(ADMIN_INTERNAL.length);
}

/**
 * Dla middleware: adres wewnętrzny, na który przepisać żądanie, "404" dla bezpośredniego /admin (gdy ustawiono
 * ADMIN_PATH), albo null, gdy żądanie nie dotyczy panelu administratora.
 */
export function adminRewrite(pathname: string, env: Env = process.env): string | null {
  const base = adminBase(env);
  if (base === ADMIN_INTERNAL) return null;
  if (pathname === base || pathname.startsWith(`${base}/`)) return ADMIN_INTERNAL + pathname.slice(base.length);
  if (pathname === ADMIN_INTERNAL || pathname.startsWith(`${ADMIN_INTERNAL}/`)) return "404";
  return null;
}
