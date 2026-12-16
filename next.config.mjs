/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow the app to hydrate when opened through either loopback host in dev.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  images: {
    // Keep optimised posters cached for 31 days to stay well inside the
    // Vercel Hobby image-transformation allowance.
    minimumCacheTTL: 2678400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
    ],
  },
};

export default nextConfig;
