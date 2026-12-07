export const clamp = (value: number, min: number, max: number): number =>
	value < min ? min : value > max ? max : value;

export const clamp01 = (value: number): number => clamp(value, 0, 1);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Asymmetric one-pole follower. `attack` and `release` are time constants in
 * seconds, so the result is independent of frame rate.
 */
export function follow(
	current: number,
	target: number,
	attack: number,
	release: number,
	dt: number
): number {
	const tau = target > current ? attack : release;
	return current + (target - current) * (1 - Math.exp(-dt / Math.max(tau, 1e-4)));
}

export function formatClock(seconds: number): string {
	const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
	const m = Math.floor(safe / 60);
	const s = safe % 60;
	return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const toDegrees = (radians: number): number => (radians * 180) / Math.PI;
