import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false, // the badge covered the composer on phones in `npm run demo`
  agentRules: false, // stops `next dev` from writing an AGENTS.md
  experimental: { agentUpgrade: false },
};

export default config;
