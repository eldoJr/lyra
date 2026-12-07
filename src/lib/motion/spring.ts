/** The house curve: a weighted expo-out. Mirrors `--ease` in app.css. */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
export const EASE_OUT_EXPO_CSS = 'cubic-bezier(0.16, 1, 0.3, 1)';

export interface SpringConfig {
	readonly stiffness: number;
	readonly damping: number;
	readonly mass?: number;
}

export const SPRINGS = {
	/** Camera: heavy, slightly under-damped so a flick overshoots a hair. */
	camera: { stiffness: 90, damping: 15, mass: 1 },
	/** Layout shifts: critically damped, no overshoot. */
	layout: { stiffness: 120, damping: 22, mass: 1 },
	/** Magnetic hover: quick and tight. */
	magnet: { stiffness: 260, damping: 20, mass: 1 },
	/** Audio bands in High Motion: snappy with a touch of overshoot. */
	band: { stiffness: 230, damping: 19, mass: 1 },
	/** Audio bands in Low Motion: critically damped, never overshoots. */
	calm: { stiffness: 40, damping: 12.65, mass: 1 }
} as const satisfies Record<string, SpringConfig>;

const MAX_SUBSTEP = 1 / 240;
const MAX_FRAME = 0.1;

/**
 * Damped harmonic oscillator integrated with semi-implicit Euler in fixed
 * substeps, so behaviour is stable at 30, 60 and 120+ Hz alike.
 */
export class Spring {
	value: number;
	target: number;
	velocity = 0;
	#config: SpringConfig;

	constructor(initial: number, config: SpringConfig) {
		this.value = initial;
		this.target = initial;
		this.#config = config;
	}

	configure(config: SpringConfig): void {
		this.#config = config;
	}

	snap(value: number): void {
		this.value = value;
		this.target = value;
		this.velocity = 0;
	}

	step(dt: number): number {
		const { stiffness, damping, mass = 1 } = this.#config;
		let remaining = Math.min(Math.max(dt, 0), MAX_FRAME);
		while (remaining > 0) {
			const h = Math.min(remaining, MAX_SUBSTEP);
			const acceleration = (-stiffness * (this.value - this.target) - damping * this.velocity) / mass;
			this.velocity += acceleration * h;
			this.value += this.velocity * h;
			remaining -= h;
		}
		return this.value;
	}

	get settled(): boolean {
		return Math.abs(this.value - this.target) < 0.001 && Math.abs(this.velocity) < 0.001;
	}
}
