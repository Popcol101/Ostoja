// Content-Security-Policy z jednorazowym nonce: przeglądarka uruchamia tylko skrypty Next.js z tym nonce
// (i ładowane przez nie – 'strict-dynamic'). Wstrzyknięty <script> z treści (np. imię w formularzu) się nie wykona.
// Next.js sam dokleja nonce do swoich skryptów, gdy znajdzie ten nagłówek w żądaniu; dlatego strony renderują się
// dynamicznie (src/app/layout.tsx).
import { NextResponse, type NextRequest } from "next/server";
import { adminRewrite } from "@/lib/admin-path";

export function contentSecurityPolicy(nonce: string, dev = false): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function middleware(request: NextRequest) {
  // Panel administratora: publiczny adres z ADMIN_PATH → /admin; bezpośrednie /admin → 404 (src/lib/admin-path.ts).
  const target = adminRewrite(request.nextUrl.pathname);
  const rewriteTo = target === "404" ? "/__nie-znaleziono" : target;
  const prefetch = request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch";

  const headers = new Headers(request.headers);
  let csp: string | null = null;
  // Prefetch nie dostaje nonce (nie renderuje skryptów), ale przepisanie adresu musi zadziałać i dla niego.
  if (!prefetch) {
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
    csp = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development");
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
  }
  let response: NextResponse;
  if (rewriteTo) {
    const url = request.nextUrl.clone();
    url.pathname = rewriteTo;
    response = NextResponse.rewrite(url, { request: { headers } });
  } else {
    response = NextResponse.next({ request: { headers } });
  }
  if (csp) response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Bez plików statycznych i obrazów – tam nie ma skryptów.
    "/((?!_next/static|_next/image|icon.svg|apple-icon.png|opengraph-image.png|brand/|sw.js|manifest.webmanifest|robots.txt).*)",
  ],
};
