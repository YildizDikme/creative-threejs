// Every length is in metres, every angle in radians, every speed is real.
// A 12-inch record, a 9-inch arm, a platter that turns at 33⅓ or 45.

export const R_EDGE = 0.1524;     // 12 inches across
export const R_START = 0.1500;    // the stylus is set down here (lead-in)
export const R_PROG = 0.1460;     // the music begins
export const R_PROG_MIN = 0.0660; // the music may not go further in
export const R_LOCK = 0.0545;     // the locked groove at the end of the side
export const R_LABEL = 0.0500;    // 100 mm paper label
export const R_HOLE = 0.0036;     // 7.24 mm spindle hole

export const RPS_CUT = 100 / 3 / 60;        // the side is cut at 33⅓ rpm
export const W33 = 2 * Math.PI * RPS_CUT;   // rad/s
export const W45 = 2 * Math.PI * 0.75;

export const MAT_TOP = 0.037;
export const REC_T = 0.0018;                // record thickness
export const REC_Y = MAT_TOP + REC_T;       // playing surface height

// Tonearm: pivot behind and to the right of the spindle, 235 mm effective length.
export const PIVOT_X = 0.19;
export const PIVOT_Z = -0.115;
export const ARM_L = 0.235;
export const ARM_H = 0.020;                 // arm tube height above the playing surface
export const PIVOT_Y = REC_Y + ARM_H;

export const LIFT_REST = 0.0035;
export const LIFT_CUE = 0.008;
export const LIFT_HELD = 0.014;

export const ENV_PER_TURN = 128;            // loudness samples per groove turn
export const TEXW = 4096;                   // data texture row width

const PD = Math.hypot(PIVOT_X, PIVOT_Z);
const PSI = Math.atan2(PIVOT_Z, PIVOT_X);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// arm angle (in the x/z plane) → stylus position
export function stylusXZ(a) {
  return [PIVOT_X + ARM_L * Math.cos(a), PIVOT_Z + ARM_L * Math.sin(a)];
}
export function rForAlpha(a) {
  const [x, z] = stylusXZ(a);
  return Math.hypot(x, z);
}
// the arm angle that puts the stylus at radius r
export function alphaForR(r) {
  const c = (r * r - PD * PD - ARM_L * ARM_L) / (2 * PD * ARM_L);
  return PSI + Math.acos(clamp(c, -1, 1));
}
export const A_REST = Math.PI / 2;
export const A_INNER = alphaForR(R_LOCK - 0.0005);

// angle of a point seen from above, counter-clockwise positive (θ = atan2(−z, x))
export const angOf = (x, z) => Math.atan2(-z, x);
export const wrapPi = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
