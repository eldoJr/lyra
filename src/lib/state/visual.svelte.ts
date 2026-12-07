import {
	BAND_COUNT,
	BANDS,
	SPECTRUM_BINS,
	computeBands,
	createLogBinMap,
	foldSpectrum
} from '#lib/audio/spectrum';
import { FFT_SIZE, type AudioEngine } from '#lib/audio/engine';
import type { FrameData, Palette } from '#lib/gl/types';
import { SPRINGS, Spring } from '#lib/motion/spring';
import { clamp01, follow } from '#lib/util/math';
import type { MotionMode } from './settings.svelte';

const BAND_WEIGHTS = [1.1, 1.2, 0.9, 0.85, 0.8, 0.9] as const;
const DISPLAY_HZ = { high: 20, low: 8 } as const;

/**
 * Turns raw analyser data into smoothed, physically-weighted values.
 * Bands pass through an attack/release follower and then a spring, and are
 * exposed as runes so UI and shader uniforms derive from one source.
 */
class VisualState {
	/** Smoothed per-band energy, 0..1. Replaced every frame. */
	bands = $state.raw<readonly number[]>(new Array(BAND_COUNT).fill(0));
	/** Same values, throttled for text and meters in the DOM. */
	display = $state.raw<readonly number[]>(new Array(BAND_COUNT).fill(0));
	signal = $state(false);
	/** True once the stage has drawn its first frame (drives the intro). */
	rendered = $state(false);
	/** True when WebGL2 could not start and the 2D dial is used instead. */
	glUnavailable = $state(false);
	/** Camera pose for the on-screen readout, throttled by the stage. */
	camera = $state.raw({ yaw: 0, pitch: 0, distance: 0 });

	energy = $derived.by(() => {
		let sum = 0;
		let weight = 0;
		for (let i = 0; i < BAND_COUNT; i++) {
			sum += this.bands[i] * BAND_WEIGHTS[i];
			weight += BAND_WEIGHTS[i];
		}
		return clamp01(sum / weight);
	});

	/** Everything the fragment shader needs that depends on audio. */
	uniforms = $derived({ bands: this.bands, energy: this.energy });

	readonly #freq = new Uint8Array(FFT_SIZE / 2);
	readonly #folded = new Uint8Array(SPECTRUM_BINS);
	readonly #spectrum = new Uint8Array(SPECTRUM_BINS);
	readonly #waveform = new Uint8Array(FFT_SIZE).fill(128);
	readonly #smoothBins = new Float32Array(SPECTRUM_BINS);
	readonly #rawBands = new Float32Array(BAND_COUNT);
	readonly #envelope = new Float32Array(BAND_COUNT);
	readonly #springs = Array.from({ length: BAND_COUNT }, () => new Spring(0, SPRINGS.band));

	#map = createLogBinMap(48000, FFT_SIZE);
	#mapRate = 48000;
	#displayClock = 0;
	#mode: MotionMode = 'high';

	tick(dt: number, engine: AudioEngine, sensitivity: number, mode: MotionMode): void {
		if (mode !== this.#mode) {
			this.#mode = mode;
			for (const spring of this.#springs) {
				spring.configure(mode === 'low' ? SPRINGS.calm : SPRINGS.band);
			}
		}
		if (engine.sampleRate !== this.#mapRate) {
			this.#mapRate = engine.sampleRate;
			this.#map = createLogBinMap(this.#mapRate, FFT_SIZE);
		}

		const live = engine.readFrequency(this.#freq);
		if (!live) this.#freq.fill(0);
		if (!engine.readWaveform(this.#waveform)) this.#waveform.fill(128);
		this.signal = live;

		const attack = mode === 'low' ? 0.09 : 0.025;
		const release = mode === 'low' ? 0.6 : 0.24;

		foldSpectrum(this.#freq, this.#map, this.#folded);
		for (let i = 0; i < SPECTRUM_BINS; i++) {
			const target = Math.min(255, this.#folded[i] * sensitivity);
			this.#smoothBins[i] = follow(this.#smoothBins[i], target, attack, release, dt);
			this.#spectrum[i] = this.#smoothBins[i];
		}

		computeBands(this.#freq, engine.sampleRate, FFT_SIZE, this.#rawBands);
		const next = new Array<number>(BAND_COUNT);
		for (let i = 0; i < BAND_COUNT; i++) {
			const shaped = clamp01(Math.pow(this.#rawBands[i] * sensitivity, 1.35) * 1.6);
			this.#envelope[i] = follow(this.#envelope[i], shaped, attack, release, dt);
			const spring = this.#springs[i];
			spring.target = this.#envelope[i];
			next[i] = clamp01(spring.step(dt));
		}
		this.bands = next;

		this.#displayClock += dt;
		if (this.#displayClock >= 1 / DISPLAY_HZ[mode]) {
			this.#displayClock = 0;
			this.display = next;
		}
	}

	frame(time: number, dt: number, palette: Palette): FrameData {
		return {
			time,
			dt,
			spectrum: this.#spectrum,
			waveform: this.#waveform,
			bands: this.uniforms.bands,
			energy: this.uniforms.energy,
			palette
		};
	}

	/** Smoothed spectrum, shared with the 2D strip. */
	get spectrum(): Uint8Array {
		return this.#spectrum;
	}
}

export const visual = new VisualState();
export { BANDS };
