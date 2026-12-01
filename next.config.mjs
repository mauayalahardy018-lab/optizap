/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    const site = process.env.SITE_URL && new URL(process.env.SITE_URL);
    if (!site || site.hostname !== "127.0.0.1") return [];
    return [{
      source: "/:path((?!api/|_next/).*)",
      has: [{ type: "host", value: "localhost" }],
      destination: site.origin + "/:path",
      permanent: false,
    }];
  },
};

export default nextConfig;
