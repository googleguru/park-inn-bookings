import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// GitHub Pages can't send security headers, so production builds get a CSP via <meta>.
// Build-only: the dev server relies on inline scripts for React Fast Refresh.
const securityHeaders = (): Plugin => {
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    // The Apps Script web app answers from script.google.com, then redirects to googleusercontent.
    "connect-src 'self' https://script.google.com https://script.googleusercontent.com",
    "frame-src https://www.google.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "upgrade-insecure-requests",
  ].join("; ");

  return {
    name: "security-headers",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: csp }, injectTo: "head-prepend" },
      { tag: "meta", attrs: { name: "referrer", content: "no-referrer" }, injectTo: "head-prepend" },
    ],
  };
};

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const endpoint = loadEnv(mode, process.cwd(), "VITE_").VITE_BOOKING_API_URL?.trim();
    if (endpoint && !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)) {
      throw new Error("Use the HTTPS Apps Script web app /exec URL for production bookings.");
    }
  }
  return {
    base: "/park-inn-bookings/",
    server: {
      host: "127.0.0.1",
      port: 8080,
    },
    plugins: [react(), securityHeaders()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
