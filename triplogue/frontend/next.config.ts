import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["http://localhost:3000", "http://192.168.1.3:3000"],

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "orhizmeassjmekdochze.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
