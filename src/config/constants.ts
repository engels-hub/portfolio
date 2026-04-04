// ── Cube / Landing ────────────────────────────────────────────────────────────
/** ms of inactivity before the cube gets an auto-spin impulse */
export const INACTIVITY_IMPULSE_DELAY = 3000
/** ms between face changes while in skills mode */
export const SKILLS_FACE_INTERVAL = 2400
/** base impulse strength applied to the cube on inactivity */
export const CUBE_IMPULSE_BASE = 0.06
/** sensitivity multiplier for pointer-drag rotation */
export const CUBE_DRAG_SENSITIVITY = 0.01
/** per-frame velocity decay factor (1 = no decay) */
export const CUBE_VELOCITY_DECAY = 0.98

// ── Camera / Scroll ───────────────────────────────────────────────────────────
/** viewports of scroll consumed per skills tour stop transition */
export const SCROLL_PER_STOP = 2
/** extra viewports of blank scroll between gallery end and skills appearing */
export const GALLERY_BUFFER_VP = 0.5
/** smooth-damp factor for camera position and look-at */
export const CAMERA_DAMP = 0.3

// ── Responsive ────────────────────────────────────────────────────────────────
/** viewport width (px) below which mobile zoom-out is applied */
export const MOBILE_BREAKPOINT = 768
/** camera Z scale factor applied on mobile */
export const MOBILE_ZOOM_FACTOR = 1.2
