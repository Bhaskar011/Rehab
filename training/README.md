# Exercise classifier training

Run from the repository root with Python 3.12, NumPy 2.3.5 and scikit-learn 1.8.0.

```sh
python3 training/train.py
npm test
```

The training script fits nine independent random forests. Each forest uses nine depth-limited trees to classify movement frames. The script serializes them to `models/forests.js` for browser inference without a Python service. `models/evaluation.json` contains held-out **synthetic** results. These metrics describe agreement with our simulator only.

For each exercise the generator creates 1,200 training and 300 independent test trajectories with 24 samples each. The trajectories simulate stable movement, two exercise-specific posture deviations and rushed motion. Labels come from the simulated state before adding tracking noise and trajectory-level bias. The thresholds in SCALES are design assumptions for a prototype. They are not medical recommendations, clinical norms or estimates derived from patients.

| Exercise | Alignment feature A | Alignment feature B |
| --- | --- | --- |
| Seated knee extension | Torso tilt | Thigh tilt |
| Mini squat | Torso tilt | Difference in knee bend when both knees are visible |
| Standing side bend | Pelvis tilt | Elbow bend on working side |
| Hip bridge | Knee angle offset | Shin tilt |
| Side leg lift | Torso tilt | Knee bend |
| Standing hip extension | Torso tilt | Knee bend |
| Elbow curl | Torso tilt | Upper arm displacement |
| Neck tilt | Shoulder tilt | Nose displacement relative to eyes |
| Shoulder raise | Torso tilt | Elbow bend |

The third feature is smoothed joint speed in degrees per second. The class order for the confusion matrices is steady, deviation A, deviation B, rushed. The app chooses the highest mean class probability. It uses separate angle, hold, visibility and return-to-rest checks for rep counting. The app reports the share of movement frames classified as steady.

## Limits

No patient videos or clinical outcome labels were used. Single-camera angles change with perspective. The classifier cannot see pain, force, unsafe loading or every compensation. Group tracks can swap when people cross paths. Validate on representative, consented recordings with clinician labels and participant-level holdouts before any clinical use. The models do not diagnose injuries or determine an appropriate treatment plan.

