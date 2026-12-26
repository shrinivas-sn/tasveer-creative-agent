import { JSDOM } from "jsdom";

// A pretend browser window for the component test. Must load before React.
const { window } = new JSDOM("<!doctype html><body></body>", { url: "http://localhost/", pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "localStorage", "HTMLElement", "Node", "Event", "MutationObserver"] as const) {
  Object.defineProperty(globalThis, name, { value: name === "window" ? window : window[name], configurable: true });
}
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
