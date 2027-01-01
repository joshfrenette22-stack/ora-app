import type { NextConfig } from "next";

// A unique id per deployment (the git commit on Vercel, else a build timestamp).
// Baked into both the client bundle and /api/version, so the client can detect
// when a newer version has been deployed and refresh itself.
const buildId = process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now());

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_ID: buildId },
  // The front page that promotes the app, and its two legal pages, are plain files
  // in public/welcome: they stand outside the app's frame, tabs and welcome.
  rewrites() {
    return [
      { source: "/welcome", destination: "/welcome/index.html" },
      { source: "/privacy", destination: "/welcome/privacy.html" },
      { source: "/terms", destination: "/welcome/terms.html" },
    ];
  },
};

export default nextConfig;
