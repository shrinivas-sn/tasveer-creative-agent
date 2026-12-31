# Tasveer: write-up

**Status: Tasveer has only run in demo mode and in tests against a stand-in for fal. It has not been tested against live fal.**

## The users and their problems

I built for someone who runs a small shop or wants a good photo, and has never written a prompt.

1. **They don't know what to type.** An empty box is where they leave.
2. **They can't tell if it's working.** A video can take minutes, and silence looks broken.
3. **The first result is nearly right.** They want to fix one thing, not start over.
4. **They worry about paying for mistakes.**

## Version 1, and why

| Feature | Problem it solves |
| --- | --- |
| One-tap starters that need one photo | 1. The prompt is already written, and says what must not change: the label, the face, the pet's markings. |
| Live progress card and Stop | 2. The user sees each step and can end it. |
| "Change something" and "Make it a video" on every picture | 3. The result goes back to the agent in the same chat. |
| Questions as buttons, "Ask me before making anything", cost line | 4. The agent checks before it spends. |
| Your own photo, video or link | Most useful work starts from something the user has. |
| Past chats with results | People come back for yesterday's picture. |

I put failure handling ahead of extra features. The app is built so that a dropped connection resumes the same run, a retry does not start a second paid run, and a run that half fails still shows what it made. I have checked this only against the stand-in, not live fal.

## What I cut for Version 2, in order

1. **Login:** chats on every device and a spending limit per person. Until then, an access code protects the credit.
2. **Brand kit:** a shop sets its logo and colours once.
3. **Save a chat as a starter:** repeat what worked in one tap.
4. **Many photos at once:** sellers have many products.
5. **Before and after slider:** easy to check nothing important changed.
6. **Model picker:** it asks a beginner to choose between names they don't know. The agent chooses in Version 1.
7. **Audio and 3D:** fewer of these users need them.

## What I learned

- **The newest version isn't always the right one.** The Agent methods are in `1.11.0-alpha.4` of the SDK and missing from the releases after it. I pinned that version and wrote down why.
- **The app treats each streamed update as the whole state, not the next piece.** Replacing the old state made reconnecting simple.
- **Closing the page should not stop the agent.** So Stop has to tell fal, and a reload has to find the run again.
- **One shared account changes the design.** Asking fal for "all chats" would show every visitor's chats, so the list stays in the user's browser.
- **A stand-in for fal paid for itself.** I could test stops, failures and lost connections without spending credit.

## What I would measure

The share of first-time visitors who download a result. Next, how many changes each result needs, and the cost of each downloaded result.
