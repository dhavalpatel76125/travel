/** @type {import('next').NextConfig} */
const nextConfig = {
  // Hide the Next.js "N" developer badge on localhost (it never shows on the live site anyway).
  devIndicators: false,
  // Classic dynamic model: pages that read the database export `dynamic = "force-dynamic"`.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
