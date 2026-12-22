# RehabFlow

A static shoulder raise coach based on the AI Rehabilitation Coach project at Global Academy of Technology. It runs in a recent desktop or mobile browser with WebAssembly support.

## Try it

Use **Play demo** to watch an illustrated set without a camera. The preview uses staged photos and sample measurements. Choose **Start session** to select a target, grant camera access and track up to five raises on each side. Keep hips, hands and both shoulders in view. **View report** offers CSV, print to PDF and a draft email in your mail app.

For a local copy, run `python3 -m http.server 3000` in the repository root and open [localhost](http://localhost:3000). Other hosts require HTTPS for camera capture. To host on GitHub Pages, serve the root of the main branch. No build, API keys or package installation are needed. Run `npm test` with Node 20 or later.

## How it works

- MediaPipe Pose Landmarker runs on the device. Browsers without the required WebGL support use a local MoveNet MultiPose model through TensorFlow.js. The setup screen checks the model on a sample photograph before requesting camera permission. The browser samples frames up to 10 times per second, smooths joint positions, and associates group members by shoulder position. Stay in the same order. Occlusion and crossing can cause identity swaps. Device capabilities limit group size.
- Each arm starts at rest. Its shoulder angle must reach the selected target for at least 200 ms and return to rest. The active arm switches automatically after five completed reps. The default target is 150 degrees.
- The form score estimates the share of movement frames with an elbow angle of at least 160 degrees and torso tilt of at most 12 degrees. The feedback uses local movement rules. These are practice estimates and are sensitive to perspective.
- Video is neither uploaded nor recorded. Local report storage can be switched off. History contains up to 150 participant reports in the current browser profile. Delete reports individually in History. Demo data never enters History or Progress.
- The research report’s trained classifier, GPT service, provider email system and reported accuracy are outside this implementation. No server receives exercise data. Only use the exercise and range approved by your clinician. Stop if you feel pain. This educational prototype has no clinical validation.

## Files and credits

- `app.js` manages sessions, camera input, history, settings and exports. `tracker.js` handles pose inference and counting. `view.js` draws overlays and renders sample data. `icons.js` contains inline icons.
- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 0.10.22-rc.20250304 and [Pose Landmarker Lite](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) are served from `assets/vision`. See the bundled Apache 2.0 license.
- [MoveNet MultiPose Lightning](https://www.kaggle.com/models/google/movenet/tfJs/multipose-lightning/1) and TensorFlow.js 4.22.0 with its WebAssembly backend are bundled in `assets/movenet` under Apache 2.0.
- DM Sans is bundled under the SIL Open Font License. Exercise photographs are AI-generated examples.

