import { App } from "@/components/App";

export const dynamic = "force-dynamic"; // read DEMO when the page is served, not at build time

export default function Page() {
  return <App demo={process.env.DEMO === "1"} />;
}
