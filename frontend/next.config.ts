import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable strict mode in dev to catch bugs early
  reactStrictMode: true,

  // All DB/server secrets now live in backend/.env
  // The only backend-related env the frontend needs is NEXT_PUBLIC_API_URL
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  },

  async redirects() {
    return [
      {
        source: '/login',
        destination: '/?auth=login',
        permanent: false,
      },
      {
        source: '/signup',
        destination: '/?auth=signup',
        permanent: false,
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: '/backend-api/:path*',
        destination: `${process.env.BACKEND_API_URL ?? 'http://localhost:4000'}/:path*`,
      },
    ];
  },

  // Tree-shake heavy icon/component libraries for smaller bundles
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "date-fns",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-select",
      "@radix-ui/react-tabs",
      "@radix-ui/react-toast",
      "@radix-ui/react-tooltip",
    ],
  },
};

export default nextConfig;
