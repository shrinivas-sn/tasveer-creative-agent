import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  experimental: { agentUpgrade: false }, // stops `next dev` from writing an AGENTS.md
};

export default config;
