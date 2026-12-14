/** @type {import('next').NextConfig} */
const nextConfig = {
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
