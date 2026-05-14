import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Disable strict mode in dev to prevent double-rendering (halves memory & CPU)
  reactStrictMode: false,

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
        // We will use a new env variable BACKEND_API_URL for the real IP
        destination: `${process.env.BACKEND_API_URL ?? 'http://140.245.206.163:5051'}/:path*`,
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
