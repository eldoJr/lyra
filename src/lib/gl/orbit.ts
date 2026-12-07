import { clamp } from '#lib/util/math';
import { SPRINGS, Spring } from '#lib/motion/spring';

const HOME = { yaw: 0.9, pitch: 0.32, distance: 4.9 } as const;
const PITCH_LIMIT = 1.25;
const DISTANCE_RANGE = [2.7, 9] as const;
const DRIFT_DELAY = 2.6;
const DRIFT_SPEED = 0.07;
const RADIANS_PER_PIXEL = 0.0058;

export interface CameraState {
	readonly yaw: number;
	readonly pitch: number;
	readonly distance: number;
}

/**
 * Spring-driven orbit camera. Pointer drag, wheel, two-finger pinch and
 * keyboard all write targets; the springs give the camera its weight.
 */
export class OrbitControls {
	readonly #yaw = new Spring(HOME.yaw, SPRINGS.camera);
	readonly #pitch = new Spring(HOME.pitch, SPRINGS.camera);
	readonly #distance = new Spring(HOME.distance, SPRINGS.camera);
	readonly #pointers = new Map<number, { x: number; y: number }>();

	#element: HTMLElement | null = null;
	#pinchStart = 0;
	#pinchDistance = 0;
	#lastInteraction = -Infinity;
	#clock = 0;
	#velocityYaw = 0;
	#velocityPitch = 0;
	#dragging = false;

	autoDrift = true;

	attach(element: HTMLElement): () => void {
		this.#element = element;
		element.addEventListener('pointerdown', this.#down);
		element.addEventListener('pointermove', this.#move);
		element.addEventListener('pointerup', this.#up);
		element.addEventListener('pointercancel', this.#up);
		element.addEventListener('wheel', this.#wheel, { passive: false });
		element.addEventListener('keydown', this.#key);
		return () => {
			element.removeEventListener('pointerdown', this.#down);
			element.removeEventListener('pointermove', this.#move);
			element.removeEventListener('pointerup', this.#up);
			element.removeEventListener('pointercancel', this.#up);
			element.removeEventListener('wheel', this.#wheel);
			element.removeEventListener('keydown', this.#key);
			this.#element = null;
		};
	}

	get dragging(): boolean {
		return this.#dragging;
	}

	reset(): void {
		this.#touch();
		this.#yaw.target = Math.round((this.#yaw.value - HOME.yaw) / (Math.PI * 2)) * Math.PI * 2 + HOME.yaw;
		this.#pitch.target = HOME.pitch;
		this.#distance.target = HOME.distance;
	}

	step(dt: number): CameraState {
		this.#clock += dt;
		if (this.autoDrift && !this.#dragging && this.#clock - this.#lastInteraction > DRIFT_DELAY) {
			this.#yaw.target += DRIFT_SPEED * dt;
		}
		return {
			yaw: this.#yaw.step(dt),
			pitch: this.#pitch.step(dt),
			distance: this.#distance.step(dt)
		};
	}

	#touch(): void {
		this.#lastInteraction = this.#clock;
	}

	#orbit(dx: number, dy: number): void {
		this.#yaw.target -= dx * RADIANS_PER_PIXEL;
		this.#pitch.target = clamp(this.#pitch.target + dy * RADIANS_PER_PIXEL, -PITCH_LIMIT, PITCH_LIMIT);
	}

	#zoom(factor: number): void {
		this.#distance.target = clamp(this.#distance.target * factor, DISTANCE_RANGE[0], DISTANCE_RANGE[1]);
	}

	#down = (event: PointerEvent): void => {
		this.#element?.setPointerCapture(event.pointerId);
		this.#pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		this.#dragging = true;
		this.#velocityYaw = this.#velocityPitch = 0;
		if (this.#pointers.size === 2) {
			this.#pinchStart = this.#pinchSpan();
			this.#pinchDistance = this.#distance.target;
		}
		this.#touch();
	};

	#move = (event: PointerEvent): void => {
		const previous = this.#pointers.get(event.pointerId);
		if (!previous) return;
		const dx = event.clientX - previous.x;
		const dy = event.clientY - previous.y;
		this.#pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

		if (this.#pointers.size >= 2) {
			const span = this.#pinchSpan();
			if (this.#pinchStart > 0 && span > 0) {
				this.#distance.target = clamp(
					this.#pinchDistance * (this.#pinchStart / span),
					DISTANCE_RANGE[0],
					DISTANCE_RANGE[1]
				);
			}
		} else {
			this.#orbit(dx, dy);
			this.#velocityYaw = this.#velocityYaw * 0.6 + dx * 0.4;
			this.#velocityPitch = this.#velocityPitch * 0.6 + dy * 0.4;
		}
		this.#touch();
	};

	#up = (event: PointerEvent): void => {
		if (!this.#pointers.delete(event.pointerId)) return;
		if (this.#pointers.size === 0) {
			// Throw: carry the last drag velocity into the spring target.
			this.#orbit(this.#velocityYaw * 7, this.#velocityPitch * 7);
			this.#dragging = false;
		}
		this.#touch();
	};

	#wheel = (event: WheelEvent): void => {
		event.preventDefault();
		const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
		this.#zoom(Math.exp(event.deltaY * unit * 0.0012));
		this.#touch();
	};

	#key = (event: KeyboardEvent): void => {
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const step = event.shiftKey ? 48 : 16;
		switch (event.key) {
			case 'ArrowLeft':
				this.#orbit(-step, 0);
				break;
			case 'ArrowRight':
				this.#orbit(step, 0);
				break;
			case 'ArrowUp':
				this.#orbit(0, -step);
				break;
			case 'ArrowDown':
				this.#orbit(0, step);
				break;
			case '+':
			case '=':
				this.#zoom(0.88);
				break;
			case '-':
			case '_':
				this.#zoom(1.14);
				break;
			case '0':
			case 'Home':
				this.reset();
				break;
			default:
				return;
		}
		event.preventDefault();
		this.#touch();
	};

	#pinchSpan(): number {
		const [a, b] = [...this.#pointers.values()];
		return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	}
}
