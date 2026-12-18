import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tuottaa itsenäisen palvelimen (.next/standalone), jota Docker-kuva käyttää.
  output: "standalone",
  serverExternalPackages: ["@react-pdf/renderer", "@libsql/client", "libsql"],
};

export default nextConfig;
