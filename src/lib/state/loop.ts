import type { FrameData } from '#lib/gl/types';
import { audio } from './audio.svelte';
import { settings } from './settings.svelte';
import { visual } from './visual.svelte';

type Subscriber = {
	readonly run: (frame: FrameData) => void;
	readonly maxFps: () => number;
	elapsed: number;
};

const MAX_DT = 0.05;
const CLOCK_INTERVAL = 0.25;

/** One requestAnimationFrame loop feeds every visual consumer. */
class FrameLoop {
	readonly #subscribers = new Set<Subscriber>();
	#raf = 0;
	#last = 0;
	#time = 0;
	#clock = 0;

	subscribe(run: (frame: FrameData) => void, maxFps: () => number = () => 240): () => void {
		const subscriber: Subscriber = { run, maxFps, elapsed: 1 };
		this.#subscribers.add(subscriber);
		return () => {
			this.#subscribers.delete(subscriber);
		};
	}

	start(): void {
		if (this.#raf) return;
		this.#last = performance.now();
		this.#raf = requestAnimationFrame(this.#tick);
	}

	stop(): void {
		cancelAnimationFrame(this.#raf);
		this.#raf = 0;
	}

	#tick = (now: number): void => {
		const dt = Math.min(MAX_DT, Math.max(0, (now - this.#last) / 1000));
		this.#last = now;
		this.#time += dt;

		visual.tick(dt, audio.engine, settings.sensitivity, settings.motion);

		this.#clock += dt;
		if (this.#clock >= CLOCK_INTERVAL) {
			this.#clock = 0;
			audio.syncClock();
		}

		for (const subscriber of this.#subscribers) {
			subscriber.elapsed += dt;
			// Allow a half-frame of slack so a 60 Hz cap still lands on 60 Hz displays.
			if (subscriber.elapsed < 1 / subscriber.maxFps() - 0.004) continue;
			const frame = visual.frame(this.#time, subscriber.elapsed, settings.palette);
			subscriber.elapsed = 0;
			subscriber.run(frame);
		}
		this.#raf = requestAnimationFrame(this.#tick);
	};
}

export const loop = new FrameLoop();
