import { describe, expect, it } from "vitest";
import { ADMIN_INTERNAL, adminBase, adminHref, adminRewrite } from "./admin-path";

describe("adres panelu administratora", () => {
  it("bez ADMIN_PATH zostaje /admin", () => {
    expect(adminBase({})).toBe("/admin");
    expect(adminHref("/admin/zaklady/1", {})).toBe("/admin/zaklady/1");
    expect(adminRewrite("/admin/zapytania", {})).toBeNull();
  });

  it("przyjmuje tylko bezpieczny, nieoczywisty adres", () => {
    expect(adminBase({ ADMIN_PATH: "/zaplecze-k7m2q9" })).toBe("/zaplecze-k7m2q9");
    expect(adminBase({ ADMIN_PATH: " /zaplecze-k7m2q9/ " })).toBe("/zaplecze-k7m2q9");
    for (const bad of ["/admin", "/a", "zaplecze-k7m2q9", "/panel", "/panel-x7k2m9", "/zaplecze/x", "/Zaplecze", "/../admin", "/_next-abc12"]) {
      expect(adminBase({ ADMIN_PATH: bad })).toBe("/admin");
    }
  });

  it("zamienia adres wewnętrzny na publiczny", () => {
    const env = { ADMIN_PATH: "/zaplecze-k7m2q9" };
    expect(adminHref("/admin", env)).toBe("/zaplecze-k7m2q9");
    expect(adminHref("/admin/zaklady/abc?ok=x", env)).toBe("/zaplecze-k7m2q9/zaklady/abc?ok=x");
    expect(adminHref("/admin?pokaz=aktywne", env)).toBe("/zaplecze-k7m2q9?pokaz=aktywne");
    expect(adminHref("/panel/zapytania", env)).toBe("/panel/zapytania");
    expect(adminHref("/administracja", env)).toBe("/administracja");
  });

  it("przepisuje adres publiczny na /admin, a bezpośrednie /admin zamyka", () => {
    const env = { ADMIN_PATH: "/zaplecze-k7m2q9" };
    expect(adminRewrite("/zaplecze-k7m2q9", env)).toBe(ADMIN_INTERNAL);
    expect(adminRewrite("/zaplecze-k7m2q9/zaklady/abc", env)).toBe("/admin/zaklady/abc");
    expect(adminRewrite("/zaplecze-k7m2q9x", env)).toBeNull();
    expect(adminRewrite("/admin", env)).toBe("404");
    expect(adminRewrite("/admin/zaklady/abc", env)).toBe("404");
    expect(adminRewrite("/administracja", env)).toBeNull();
    expect(adminRewrite("/panel", env)).toBeNull();
  });
});
