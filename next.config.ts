import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Every theater's poster CDN must be listed here or next/image rejects
    // the src at runtime. Update this when adding a new theater adapter.
    remotePatterns: [
      { protocol: "https", hostname: "cms-assets.webediamovies.pro" },
      { protocol: "https", hostname: "all.web.img.acsta.net" },
      { protocol: "https", hostname: "indy-systems.imgix.net" },
      { protocol: "https", hostname: "img.vwassets.com" },
      { protocol: "https", hostname: "s3.amazonaws.com", pathname: "/nightjarprod/**" },
    ],
  },
};

export default nextConfig;
