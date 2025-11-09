import type { LoaderFunctionArgs } from "@remix-run/node";

const serviceWorkerSource = `
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", () => self.clients.claim());
`.trim();

export async function loader(_: LoaderFunctionArgs) {
  return new Response(serviceWorkerSource, {
    headers: {
      "Content-Type": "application/javascript",
      "Cache-Control": "no-store",
      "Service-Worker-Allowed": "/",
    },
  });
}
