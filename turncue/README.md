# TurnCue

**An ASL explanation, a demonstration, then time to try it.**

[Open TurnCue](https://aviad12g.github.io/av/) · [Portable studio](TurnCue.html) · [Watch the 84-second demo](https://youtu.be/s0NuKW5vrtY) · [Read the captions](docs/TurnCue.vtt) · [Open the original web demo](https://turncue.aviadcoh.chatgpt.site/)

![TurnCue showing a paper jet with five lesson steps and an independent playback control](docs/lesson.png)

A student following a craft tutorial can miss a small hand movement while looking at a signed explanation. TurnCue lets the teacher record each just once. Studio connects the two timelines and the lesson plays them in sequence. The original signing stays intact and can be replayed independently of the task.

## Try the new player in 30 seconds

Open [the studio](https://aviad12g.github.io/av/). No account or key is needed for this rehearsal. Select **Try both tracks**, turn on **Wait before action** and press Play. Read the first card, then look away for a few seconds. The fold waits until you choose **Show action** or press **A**. Press **S** to revisit the explanation. Pause after each step is a separate setting, so you decide when to start watching and when to try the step yourself.

The live and portable editions add the learner-controlled pause, direct two-track preview and keyboard shortcuts. The original web demo and walkthrough show the earlier automatic transition. For offline use, open [TurnCue.html](TurnCue.html) on GitHub and choose **Download raw file**. Open the saved file in a browser. Use the hosted app for live recognition if your browser restricts requests from downloaded files.

## Edit the two tracks without an API key

1. Play **Fold a paper jet**. Each fold pauses at the end. Slow down, replay or choose another step.
2. Open **Studio** and choose **Try both tracks**. The two practice videos are original text cards and folding diagrams. They use handwritten timestamps. There is no ASL or live model output in this rehearsal.
3. Play the two cuts for step two. Change the action end from 7 to 7.1 seconds. The next action now starts at 7.1 seconds too. Change the wording or split a step.
4. Choose **Preview**. Watch the card give way to the action and replay either one. Go back to Studio. Confirm every step and export the lesson.
5. Open the saved HTML file in a browser with the network disconnected. WebVTT export follows the original instruction track. The public demo clips are cleared for this exercise.

## Make a signed lesson

Choose **New lesson**. Use a continuous, consenting ASL explanation and a separate action video in the same order, each 0.5–360 seconds and up to 45 MiB. For broad compatibility use H.264 MP4. Both play muted. The browser must support both codecs.

- **Sign-Speak IRIS 5** requires a quota-limited publishable key from [Sign-Speak](https://client.sign-speak.com/portal/keys), permission from people in the clip and available credit. This sends the signing and lesson title to Sign-Speak. The action video stays in the browser.
- **Completed response** imports the provider's completed translation JSON for the exact signing video. No network request.
- **Manual** starts with evenly spaced cuts. Supply the instructions and adjust timing locally.

**Review is essential.** ASL and English have different structures. A machine caption can miss signs, merge instructions or order words differently. Check boundaries, wording and intended meaning with a fluent signer. Keep the original signed explanation available to students. This tool is for low-risk tutorials. It has not been evaluated as an interpreter or tested for educational outcomes.

## How the timelines meet

[The provider client](app/lib/iris.js) sends a multipart file, purpose first, checks readiness and starts an idempotent `iris.5.glance` job at `POST /v1/sign/translations`. It polls until completion, requests cancellation when interrupted and attempts to delete its temporary upload. It separates job status from upload status. Its integration tests use a simulated transport.

[The editor](app/lib/lesson.js) merges fragments and cuts pauses at their midpoints. It retains pre-roll and the end of each recording. The action timeline uses at most 420 local 40 × 24 samples. For each cut, the cost combines disagreement with a time estimate and a penalty for motion. Prefix minima find an ordered set of cuts in O(steps × samples). This favors a still moment near the estimate. It does not infer the meaning of an action. An editor can correct both timelines independently. Moving a cut reopens both adjacent steps for review.

[The standalone export](app/export.js) contains only the player, selected lesson, fonts, diagrams and any original clips. It excludes the client, key and API identifiers. Original audio, metadata and unused material inside those files may be recoverable. Share only with permission. The page requests no external resources.

## Development

Use Node.js 22 or newer.

```sh
npm ci
npm test
npm run build
npm start
```

Open `http://127.0.0.1:5173/`. The build emits a static site in `dist/`. Run `node tools/portable.mjs` after the build to create the self-contained studio in `dist/TurnCue.html`. No account or backend is needed for the local exercise.

For end-to-end checks, install Chromium, Python Playwright and FFmpeg. Set `CHROME` if your browser binary is elsewhere.

```sh
python -m pip install playwright
CHROME=/usr/bin/chromium python test/ui.py
```

The suite routes requests to local build files with external networking disabled. It checks layouts from 320 through 1440 pixels, caption import, edits, export, replay, and automated axe checks of WCAG 2.0/2.1 A and AA rules. Automated checks cover only a subset of accessibility. For the practice footage, `node tools/render.mjs` can regenerate both clips with FFmpeg and DejaVu Sans installed.

## Live verification on December 26, 2026

The hosted studio sent a three-second text-only control through the real IRIS 5 Glance workflow. The app showed the queue and translation states, reported no signing, confirmed the temporary input deletion request succeeded and kept the existing lesson. Analytics counted one recognition request. The temporary publishable key was revoked. No credentials are needed to try the included rehearsal.

This control checks the connection and the empty-result behavior. It cannot measure ASL accuracy. The timings in the included rehearsal are written by hand. A consenting signer and a fluent reviewer are still needed to assess signed lesson quality.

## Evidence and limits

- [Design notes, research and evaluation plan](docs/design.md)
- [Privacy and consent](docs/privacy.md)
- [Walkthrough transcript](docs/TurnCue.vtt)

Made by Aviad Cohen for the IRIS 5 Hackathon in December 2026. The player, authoring workflow, geometry, alignment algorithm, API client and tests were made during the build window with AI assistance. The paper folds are procedural. The English walkthrough uses synthetic narration. Fonts are Manrope and Space Grotesk, with the original SIL Open Font Licenses in [app/assets](app/assets). Sign-Speak owns its services and marks.
