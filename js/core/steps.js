// Small-step controls for people without a touch screen to twist or pinch on.
export const TILT_MAX = 30;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const stepTilt = (t, d) => clamp((t || 0) + d, -TILT_MAX, TILT_MAX);
export const tiltWords = (t) => (!t ? 'Straight' : `${Math.abs(t)}° ${t < 0 ? 'left' : 'right'}`);
export const stepCapSize = (size, d) => clamp((size || 16) + d, 10, 40);
export const stepWidth = (w, d) => clamp(Math.round(w + d), 80, 1000);
