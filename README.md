# Air Pet 🐾

A virtual pet you look after with your hands in front of the webcam. Hand tracking runs fully in the browser with MediaPipe Hand Landmarker. There's no backend, and video never leaves your device.

```bash
npm install
npm run dev        # http://localhost:5173
```

Camera access needs `localhost` or HTTPS. The MediaPipe WASM runtime is copied from `node_modules` into `public/mediapipe/wasm` (by the `postinstall`/`predev` scripts). The ~8 MB MediaPipe Gesture Recognizer model downloads from Google's model storage on first use (`GESTURE_MODEL_URL` in `src/vision/handTracker.ts`; it falls back to the plain hand landmarker if it can't load). To self-host it, drop the `.task` file in `public/` and point that constant at it.

If gestures misbehave, open **🧪 Gesture Lab** (Camera panel). It shows the live skeleton, per-finger state, both gesture scores (geometry and AI model) against the threshold, and a pinch meter, plus a Relaxed/Normal/Strict sensitivity setting.

## Gestures

| Gesture | Kind | What it does |
|---|---|---|
| ✋ Open palm | static | Pet notices you; dogs/penguins follow your hand; high-fives |
| 🤏 Pinch / release | static + hysteresis | Grab food, grab/throw the ball, "air-click" scene buttons |
| 🤏 → mouth | dynamic | Feed |
| 👋 Gentle stroke over the pet | dynamic (speed + distance) | Petting → hearts; too fast startles it |
| 👈 👉 Swipe | dynamic (velocity window) | Kick the ball / send the pet walking |
| ✊ Fist | static | Pauses that hand's interaction; pet gets confused |
| 👍 Thumbs up | static | Reward |
| ✌️ Peace | static | Open/close play mode |
| ☝️ Point | static | Follow My Finger |

## Games

Show ✌️ (or press 🎮) to open the game picker. Pinch a card in the air to start.

**🕹️ Arcade** rounds are short (about 1 minute or 3 lives). Each round pays coins and friendship XP and keeps your best score:

| Game | Controls | Goal |
|---|---|---|
| 🫧 Bubble Bop | Poke bubbles with any fingertip (or pinch them) | Pop chains for ×2/×3 combos. ⭐ is worth 3, and 💣 costs 5 seconds |
| 🍩 Snack Rain | Move your open palm to steer the pet; swipe to dash | Catch falling food in its mouth, and avoid 🌶️ and 🪨 |
| ✨ Firefly Catch | Close your hand into a fist around fireflies | Fill the jar at night. Golden ones are worth 3, and 🪲 beetles cost points |
| 🐾 Paw Says | Copy the pose on the card (✋ ✊ 👍 ✌️ ☝️ 🤏) | Memory game: the sequence grows by one pose every round |
| 🪄 Magic Trace | Pinch or point to draw over the glowing outline | Trace 5 shapes; accurate ones come to life |

**🐾 Play with your pet**: Catch the Ball, Follow My Finger, Hide & Seek, High Five.

Arcade games live in `src/game/arcade/`. Each is a small `ArcadeGame` module (`init` / `update` / `onEvent`) that draws on one canvas through an `ArcadeCtx` (hands in scene pixels, pet position, `score`, `loseLife`, `petGoTo`…). `components/scene/arcadeRunner.ts` hosts them: timer, lives, pop-ups and payout. To add a game, write a module and append it to `ARCADE_GAMES`.

## Architecture

```
src/
  vision/         framework-free CV: camera + HandLandmarker loop, One-Euro smoothing,
                  rule-based classifier (soft scores → confidence), temporal engine
                  (frame voting, pinch hysteresis, swipe detection, cooldowns, events)
  store/          zustand: visionStore (per-frame vanilla store + low-freq status),
                  petStore (persisted save), sceneStore (reactions/effects), gameStore
  game/           species & personalities, items/shop, progression & daily challenges,
                  petBrain (every reaction & stat change goes through here)
  audio/sfx.ts    Web-Audio-synthesised sounds (no assets)
  components/
    scene/        PetScene, useWorld (rAF simulation loop: cursors, feeding, petting,
                  ball physics, mini-games), Pet (placeholder SVG pet)
    panels/       Header, CameraPanel (preview + skeleton), StatusPanel, Toolbar, modals
```

* **Performance.** Detection runs only on new video frames and is capped at 30/s. Hand frames go to a vanilla store that the game loop and skeleton canvas read directly. React only re-renders when something discrete changes (gesture label, animation, stats).
* **Tuning.** Sensitivity profiles (confidence, hold time, pinch distances, swipe distance/speed) live in `SENSITIVITY` in `src/vision/gestureEngine.ts`. Finger-angle ranges are in `gestureClassifier.ts`.
* **Replacing the art.** `components/scene/Pet.tsx` is a placeholder vector pet driven by `{ species, anim, quirk, equipped, lookX, lookY, size }`. Swap it for Lottie, Rive, sprites, or a 3D model behind the same props without touching game logic.
