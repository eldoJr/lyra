import { clamp01 } from '#lib/util/math';

export interface BandDefinition {
	readonly id: string;
	readonly label: string;
	readonly lo: number;
	readonly hi: number;
}

export const BAND_COUNT = 6;

export const BANDS: readonly BandDefinition[] = [
	{ id: 'sub', label: 'Sub', lo: 20, hi: 60 },
	{ id: 'bass', label: 'Bass', lo: 60, hi: 250 },
	{ id: 'low-mid', label: 'Low mid', lo: 250, hi: 500 },
	{ id: 'mid', label: 'Mid', lo: 500, hi: 2000 },
	{ id: 'high-mid', label: 'High mid', lo: 2000, hi: 6000 },
	{ id: 'air', label: 'Air', lo: 6000, hi: 16000 }
];

export const SPECTRUM_BINS = 256;

/** Average magnitude (0..1) of the FFT bins between `lo` and `hi` Hz. */
export function bandAverage(
	freq: Uint8Array,
	sampleRate: number,
	fftSize: number,
	lo: number,
	hi: number
): number {
	const hzPerBin = sampleRate / fftSize;
	const first = Math.max(0, Math.floor(lo / hzPerBin));
	const last = Math.min(freq.length - 1, Math.max(first, Math.ceil(hi / hzPerBin)));
	let sum = 0;
	for (let i = first; i <= last; i++) sum += freq[i];
	return sum / ((last - first + 1) * 255);
}

export function computeBands(
	freq: Uint8Array,
	sampleRate: number,
	fftSize: number,
	out: Float32Array
): Float32Array {
	for (let i = 0; i < BAND_COUNT; i++) {
		const { lo, hi } = BANDS[i];
		out[i] = clamp01(bandAverage(freq, sampleRate, fftSize, lo, hi));
	}
	return out;
}

/**
 * Builds a lookup of [start, end) FFT bin ranges for `count` bins spaced
 * logarithmically between `minHz` and `maxHz`. Ranges never collapse to empty.
 */
export function createLogBinMap(
	sampleRate: number,
	fftSize: number,
	count: number = SPECTRUM_BINS,
	minHz = 30,
	maxHz = 16000
): Uint16Array {
	const map = new Uint16Array(count * 2);
	const hzPerBin = sampleRate / fftSize;
	const maxBin = fftSize / 2 - 1;
	const ratio = maxHz / minHz;
	for (let i = 0; i < count; i++) {
		const from = minHz * Math.pow(ratio, i / count);
		const to = minHz * Math.pow(ratio, (i + 1) / count);
		const start = Math.min(maxBin, Math.floor(from / hzPerBin));
		const end = Math.min(maxBin + 1, Math.max(start + 1, Math.ceil(to / hzPerBin)));
		map[i * 2] = start;
		map[i * 2 + 1] = end;
	}
	return map;
}

/** Folds linear FFT magnitudes into log-spaced bins using the peak of each range. */
export function foldSpectrum(src: Uint8Array, map: Uint16Array, out: Uint8Array): Uint8Array {
	const count = map.length / 2;
	for (let i = 0; i < count; i++) {
		const end = Math.min(map[i * 2 + 1], src.length);
		let peak = 0;
		for (let j = map[i * 2]; j < end; j++) if (src[j] > peak) peak = src[j];
		out[i] = peak;
	}
	return out;
}
