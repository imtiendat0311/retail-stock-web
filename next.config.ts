import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mssql", "tedious"],
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
