# Lyra

> A spatial music visualizer that reacts to ambient audio, turning any environment into an interactive art installation.

Lyra is a browser-based audio visualizer for live microphone input, uploaded tracks, or a built-in generative piece. It renders with WebGL2 shaders driven by real-time FFT data, and it ships a Low Motion mode that replaces the shader with a calm 2D dial. The motion toggle, the `prefers-reduced-motion` handling and the keyboard support are built for WCAG 2.1 AA.

![Idle state](docs/idle.png)

| Planet | Dome |
| --- | --- |
| ![Planet scene](docs/planet.png) | ![Dome scene](docs/dome.png) |
| **Glacier theme** | **Low Motion** |
| ![Glacier theme](docs/glacier.png) | ![Low Motion dial](docs/low-motion.png) |

## Features

- **Three sources:** a self-playing generative demo (no permission needed), the microphone (analysed only, never played back, so there is no feedback), and local files via picker or drag-and-drop.
- **Two scenes:** `01 Planet` is a raymarched sphere displaced by the spectrum, with topographic contours and an orbital ring. `02 Dome` puts you inside a dome lined with spectrum pillars. Switch with the header control or the `1` and `2` keys.
- **Orbit camera:** drag, wheel, pinch or keyboard, driven by springs.
- **Motion modes:** a High/Low toggle sits in the header. Low Motion turns the shader off and draws a static dial. The default follows `prefers-reduced-motion`, and later OS changes are followed until you choose.
- **Themes:** Ember, Glacier and Orchid. CSS custom properties are the single source of colour, and the GPU reads its palette from them.
- **Intro:** a progress counter tied to real loading (fonts and first frame) with a Skip button. It is skipped entirely for reduced motion.

## Keyboard

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `1` / `2` | Planet / Dome scene |
| `M` | Toggle High / Low Motion |
| `R` or `0` | Reset camera |
| Arrow keys, `+`, `-` | Orbit and zoom (with the stage focused) |
| `Esc` | Stop and return to source selection |

## Stack

`SvelteKit` (Svelte 5 runes), `TypeScript`, `Tailwind CSS v4`, `WebGL2`, `Web Audio API`, `Vitest`, static adapter.

Howler.js and Resonance Audio from the original plan were not used. The Web Audio API covers playback and analysis directly, and nothing needs spatialised sources yet.

## Getting started

```sh
npm install
npm run dev       # development server
npm run check     # svelte-check + TypeScript
npm test          # unit tests (spectrum maths, spring integration)
npm run build     # static site in ./build
npm run preview   # serve the production build
```

Requires Node 22 or newer. Microphone access needs a secure context (`localhost` or HTTPS).

## Architecture

```
src/lib/
  audio/    engine.ts (Web Audio graph), demo.ts (generative piece), spectrum.ts (bands, log bins)
  gl/       webgl-renderer.ts, shaders.ts, canvas-renderer.ts (Low Motion), orbit.ts, palette.ts
  motion/   spring.ts (damped-spring integrator), magnetic.ts (hover action)
  state/    settings, audio and visual stores (runes), loop.ts (single rAF loop)
  components/  Stage, Hero, SourceList, Dock, Readout, SceneSwitch, MotionToggle, ThemePicker, Intro, ...
```

- One `requestAnimationFrame` loop reads the analyser once per frame, smooths it, and feeds every consumer.
- Each band goes through an attack/release follower and then a spring. `$derived` values map the bands to shader uniforms.
- A resolution governor lowers the canvas scale if frames run slow, and raises it again when they recover.
- The motion curve is `cubic-bezier(0.16, 1, 0.3, 1)`. Animations use `transform`, `translate`, `scale` and `opacity`.

## Roadmap

### 1. Audio Foundation & Visualizer Scaffold
- [x] Initialize SvelteKit project with TypeScript and TailwindCSS
- [x] Microphone input and audio playback via the Web Audio API
- [x] Basic visualization with a Canvas 2D fallback

### 2. WebGL Shader Integration
- [x] WebGL2 context and shader pipeline
- [x] Fragment shader reacting to FFT data
- [x] Camera controls (orbit) for spatial navigation

### 3. Reactivity & State Management
- [x] Svelte 5 runes (`$state`, `$derived`) map FFT bands to shader uniforms
- [x] Smooth interpolation with attack/release followers and springs
- [x] Store for themes and user settings (persisted)

### 4. Accessibility & Motion Controls
- [x] `prefers-reduced-motion` disables the shader
- [x] Prominent High / Low Motion toggle
- [x] Keyboard-navigable controls with ARIA labels (needs a screen-reader pass)


## Known limits

- Screenshots were taken in headless Chrome with a software GPU. Real-GPU frame rates, including the 120fps goal, have not been measured.
- Microphone, file upload and the screen-reader experience have not been tested by hand.
- The Planet scene looks best at modest volume. Loud bass produces a strongly displaced surface.
