// The whole app in demo mode: real components, real routes, real fal SDK. Only fal's servers are stand-ins.
import "./setup-dom";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

process.env.DEMO = "1";
process.env.DEMO_MS = "1000";
const { App } = await import("../components/App");
const access = await import("../app/api/access/route");
const chat = await import("../app/api/chat/route");
const response = await import("../app/api/responses/[id]/route");
const answer = await import("../app/api/responses/[id]/answer/route");
const cancel = await import("../app/api/responses/[id]/cancel/route");
const conversation = await import("../app/api/conversations/[id]/route");
const cost = await import("../app/api/conversations/[id]/cost/route");
const upload = await import("../app/api/upload/route");
const files = await import("../app/api/demo-files/[id]/route");
const { demoStore } = await import("../lib/demo-fal");

let dropStreams = 0; // how many of the next streams to cut after their first line
let costDown = false;

globalThis.fetch = (async (path: string, init?: RequestInit) => {
  const { signal: _signal, ...rest } = init ?? {};
  const request = new Request(`http://localhost${path}`, rest);
  const [, , area, id, action] = path.split("/");
  const context = { params: Promise.resolve({ id }) };
  if (area === "chat") return cut(await chat.POST(request));
  if (area === "access") return access.GET(request);
  if (area === "upload") return upload.POST(request);
  if (area === "demo-files") return files.PUT(request, context);
  if (area === "responses" && action === "answer") return answer.POST(request, context);
  if (area === "responses" && action === "cancel") return cancel.POST(request, context);
  if (area === "responses") return cut(await response.GET(request, context));
  if (action === "cost") {
    if (costDown) return Response.json({ error: "Couldn't reach fal just now." }, { status: 502 });
    return cost.GET(request, context);
  }
  return request.method === "DELETE" ? conversation.DELETE(request, context) : conversation.GET(request, context);
}) as typeof fetch;

async function cut(full: Response) {
  if (dropStreams === 0) return full;
  dropStreams -= 1;
  const reader = full.body!.getReader();
  const { value } = await reader.read();
  void reader.cancel();
  return new Response(value);
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  demoStore.runs.clear();
});

const LONG = { timeout: 9000 };
function ask(text: string) {
  fireEvent.change(screen.getByLabelText("Describe what you want"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

test("a request goes in and a picture comes back, then changing it keeps the same chat", async () => {
  render(<App demo />);
  ask("a red bottle on a table");
  await screen.findByText("Making the image", {}, LONG);
  const picture = await screen.findByAltText("Result", {}, LONG);
  assert.equal(picture.getAttribute("src"), "/demo/sample.svg");

  fireEvent.click(screen.getByRole("button", { name: "Change something" }));
  ask("make the background blue");
  await waitFor(() => assert.equal(screen.getAllByAltText("Result").length, 2), LONG);
  const runs = [...demoStore.runs.values()];
  assert.equal(new Set(runs.map((run) => run.conversationId)).size, 1);
  assert.match(JSON.stringify(runs[1].input), /fal\.input_artifact/);
});

test("one tap on a starter and one photo is enough", async () => {
  render(<App demo />);
  fireEvent.click(screen.getByRole("button", { name: /Product studio shot/ }));
  const photo = new File(["x"], "bottle.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByLabelText("Photo for the chosen starter"), { target: { files: [photo] } });
  await screen.findByAltText("Result", {}, LONG);
  assert.match(JSON.stringify([...demoStore.runs.values()][0].input), /input_image/);
});

test("the agent's questions are answered in the thread", async () => {
  render(<App demo />);
  fireEvent.click(screen.getByRole("button", { name: /Festival offer poster/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Ugadi" }, LONG));
  const send = screen.getByRole<HTMLButtonElement>("button", { name: "Send answers" });
  assert.equal(send.disabled, true); // one question is still open
  fireEvent.change(screen.getByLabelText(/What is the shop called/), { target: { value: "Asha Stores, 20% off" } });
  fireEvent.click(send);
  await screen.findByAltText("Result", {}, LONG);
});

test("saying no to an approval makes nothing", async () => {
  render(<App demo />);
  fireEvent.click(screen.getByLabelText("Ask me before making anything"));
  ask("a video of the sea");
  fireEvent.click(await screen.findByRole("button", { name: "Don't make it" }, LONG));
  await screen.findByText(/I haven't made anything/, {}, LONG);
  assert.equal(screen.queryByAltText("Result"), null);
});

test("a dropped connection picks up the same run and never starts a second", async () => {
  dropStreams = 2;
  render(<App demo />);
  ask("a green chair");
  await screen.findByAltText("Result", {}, LONG);
  assert.equal(demoStore.runs.size, 1);
});

test("Stop stops the run at fal", async () => {
  render(<App demo />);
  ask("a very slow picture");
  fireEvent.click(await screen.findByRole("button", { name: "Stop" }, LONG));
  await screen.findByText(/^Stopped\./, {}, LONG);
});

test("a failure is explained and can be tried again", async () => {
  render(<App demo />);
  ask("please fail");
  await screen.findByText(/Try another one/, {}, LONG);
  assert.ok(screen.getByRole("button", { name: "Try again" }));
});

test("an old chat reopens with its results, and can be deleted", async () => {
  const first = render(<App demo />);
  ask("a blue lamp");
  await screen.findByAltText("Result", {}, LONG);
  first.unmount(); // like closing the tab

  render(<App demo />);
  fireEvent.click(await screen.findByRole("button", { name: "a blue lamp" }));
  await screen.findByAltText("Result", {}, LONG);

  window.confirm = () => true;
  fireEvent.click(screen.getByRole("button", { name: "Delete a blue lamp" }));
  await waitFor(() => assert.equal(demoStore.runs.size, 0));
  assert.equal(screen.queryByRole("button", { name: "a blue lamp" }), null);
});

test("with an access code set, visitors are asked for it before anything else", async () => {
  process.env.ACCESS_CODE = "mango";
  render(<App demo />);
  const box = await screen.findByLabelText("Access code", {}, LONG);
  fireEvent.change(box, { target: { value: "banana" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByText(/didn't work/, {}, LONG);
  fireEvent.change(box, { target: { value: "mango" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));

  // The photo starters upload first, so the code has to be in place by now.
  fireEvent.click(await screen.findByRole("button", { name: /Pet portrait/ }, LONG));
  const photo = new File(["x"], "dog.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByLabelText("Photo for the chosen starter"), { target: { files: [photo] } });
  await screen.findByAltText("Result", {}, LONG);
  delete process.env.ACCESS_CODE;
});

test("a cost line that can't load never offers to pay for the result again", async () => {
  costDown = true;
  render(<App demo />);
  ask("a red kite");
  await screen.findByAltText("Result", {}, LONG);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(screen.queryByRole("button", { name: "Try again" }), null);
  costDown = false;
});

test("the page scrolls again once a result has loaded, so its buttons are visible", async () => {
  let scrolls = 0;
  window.HTMLElement.prototype.scrollIntoView = () => void (scrolls += 1);
  render(<App demo />);
  ask("a paper boat");
  const picture = await screen.findByAltText("Result", {}, LONG);
  await new Promise((resolve) => setTimeout(resolve, 300));
  const before = scrolls;
  fireEvent.load(picture);
  assert.equal(scrolls, before + 1);
  delete (window.HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
});

test("works in browsers where scrolling returns a promise, as current Chrome does", async () => {
  window.HTMLElement.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
  render(<App demo />);
  ask("a yellow cup");
  await screen.findByAltText("Result", {}, LONG);
  delete (window.HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
});
