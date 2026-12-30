# Nexora demo video

Screens are captured from the running app, then animated with Remotion.

```bash
npm install
npx playwright install chromium
```

Record from your live site, with real AI replies:

```bash
npm run capture -- https://nexora-gamma-eight-19.vercel.app
```

Or record from `npm run dev` in the project root with scripted AI replies
(the video then says so on screen):

```bash
npm run capture
```

The voiceover lines are in `narration.json`. To change them, run
`python narrate.py <model folder>` (see the top of that file).

Run `python music.py` once to write the background track (needs numpy and soundfile).

Preview, then export to `out/nexora-demo.mp4`:

```bash
npm run studio
```

```bash
npm run render
```

Captions are in `src/Demo.tsx`. Remotion is free for individuals and teams of up
to three people; check https://remotion.dev/license otherwise.
