# RehabFlow

A browser-based exercise coach based on the AI Rehabilitation Coach project at Global Academy of Technology. It runs in a recent desktop or mobile browser with WebAssembly support.

## Try it

[GitHub Pages](https://bhaskar011.github.io/Rehab/) · [Vercel](https://rehabflow-psi.vercel.app/)

Start in **Exercises**. Select a body area or search by name. Use **Exercise guide** to review the pose and camera position, **Play demo** to see a sample session or **Start session** to set an individual practice plan. Pick a side, angle, hold time and rep count appropriate to the plan your physiotherapist approved. Stop if you feel pain or dizziness.

| Body area | Exercises | Camera |
| --- | --- | --- |
| Knee | Seated knee extensions, supported mini squats | Side |
| Back | Standing side bends, hip bridges | Front, side |
| Hip | Side leg lifts, standing hip extensions | Front, side |
| Shoulder | Shoulder raises | Front |
| Elbow | Elbow curls | Side |
| Neck | Seated neck tilts | Front |

**View report** offers CSV, print to PDF and **Email report**. Enter one recipient and choose Gmail, Outlook or Outlook for work. The link pre-fills the recipient, subject and plain-text report. Check the recipient and press Send in webmail. Opening a compose link shares the selected report with the provider and may leave it in browser history. Copy report is available if you prefer to paste it yourself or if signing in clears the draft. No account credentials or recipient addresses are stored by RehabFlow.

For a local copy, run `python3 -m http.server 3000` in the repository root and open [localhost](http://localhost:3000). Other hosts require HTTPS for camera capture. To host on GitHub Pages, serve the root of the main branch. No build, API keys or package installation are needed. Run `npm test` with Node 20 or later.

## How it works

- MediaPipe Pose Landmarker runs on the device. Browsers without the required WebGL support use a local MoveNet SinglePose or MultiPose model through TensorFlow.js. The setup screen checks the model on a sample photograph before requesting camera permission. The browser samples frames up to 10 times per second, smooths joint positions, and associates group members by shoulder position. Stay in the same order. Occlusion and crossing can cause identity swaps. Device capabilities limit group size.
- The selected joint starts at rest, reaches the chosen angle for the selected hold time and returns. Where two sides are selected, the app switches from right to left. For side-on views turn so the working limb is nearest the camera.
- A separate random forest for each movement classifies alignment and speed. All nine were trained on simulated examples. [Reproduce the training and review its limitations](training/README.md). No clinical effectiveness has been established.
- Video is neither uploaded nor recorded. Local report storage can be switched off. History contains up to 150 participant reports in the current browser profile. Delete reports individually in History. Demo data never enters History or Progress.
- The research report’s original classifier, GPT service, automatic SMTP delivery and reported accuracy are outside this implementation. Form feedback runs on the device. Reports leave the browser only when the user chooses to share or export them. Only use the exercise and range approved by your clinician. Stop if you feel pain. This educational prototype has no clinical validation.

## Exercise references

The guides adapt general movement descriptions from [NHS strength exercises](https://www.nhs.uk/live-well/exercise/strength-exercises/), [NHS flexibility exercises](https://www.nhs.uk/live-well/exercise/flexibility-exercises/), [AAOS knee conditioning](https://www.orthoinfo.org/bodypart/kneelower-leg/knee-conditioning-program/) and [AAOS spine conditioning](https://www.orthoinfo.org/bodypart/back/spine-conditioning-program/). The shoulder raise follows the original project. The software defaults are demonstration parameters, not prescribed doses.

## Files and credits

- `app.js` manages sessions, camera input, history, settings and exports. `tracker.js` handles pose inference and counting. `view.js` draws overlays and renders sample data. `icons.js` contains inline icons.
- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 0.10.22-rc.20250304 and [Pose Landmarker Lite](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) are served from `assets/vision`. See the bundled Apache 2.0 license.
- [MoveNet SinglePose Lightning](https://www.kaggle.com/models/google/movenet/tfJs/singlepose-lightning/4), [MoveNet MultiPose Lightning](https://www.kaggle.com/models/google/movenet/tfJs/multipose-lightning/1) and TensorFlow.js 4.22.0 with its WebAssembly backend are bundled in `assets/movenet` under Apache 2.0.
- DM Sans is bundled under the SIL Open Font License. Exercise photographs are AI-generated examples.

