// Head pitch (up/down tilt) from MediaPipe Face Landmarker landmarks.
//
// Uses the line from the top of the forehead (landmark 10) to the bottom of the
// chin (landmark 152). Facing the camera that line is vertical; tilting the head
// back brings the chin toward the camera and the forehead away from it.
// Landmark x and z share a scale (image width), y is relative to image height,
// so y is converted to width units with the frame's aspect ratio.

const FOREHEAD = 10;
const CHIN = 152;

/**
 * @param {{x:number,y:number,z:number}[]} landmarks normalized landmarks
 * @param {number} aspect frame width / height
 * @returns {number} degrees, positive = head tilted up
 */
export function pitchFromLandmarks(landmarks, aspect) {
  const top = landmarks[FOREHEAD];
  const bottom = landmarks[CHIN];
  const dy = (bottom.y - top.y) / aspect;
  const dz = bottom.z - top.z; // negative when the chin is closer to the camera
  return (Math.atan2(-dz, dy) * 180) / Math.PI;
}
