import { PoseLandmarker } from "@mediapipe/tasks-vision";
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";

const create = (delegate) =>
  PoseLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    {
      baseOptions: {
        modelAssetPath: "/pose/pose_landmarker_lite.task",
        delegate,
      },
      runningMode: "VIDEO",
      numPoses: 1,
    },
  );

/** Every file comes from this site and the picture never leaves the device. */
export async function createPoseDetector() {
  try {
    return await create("GPU");
  } catch (err) {
    console.warn("Pose model falls back to the processor:", err.message);
    return create("CPU");
  }
}
