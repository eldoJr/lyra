import { describe, expect, it } from 'vitest';
import { bandAverage, computeBands, createLogBinMap, foldSpectrum, BAND_COUNT } from './spectrum';

const SR = 48000;
const FFT = 2048;

describe('bandAverage', () => {
	it('returns the mean magnitude of bins inside the range', () => {
		const freq = new Uint8Array(FFT / 2);
		const hz = SR / FFT;
		for (let i = Math.floor(500 / hz); i <= Math.ceil(2000 / hz); i++) freq[i] = 255;
		expect(bandAverage(freq, SR, FFT, 500, 2000)).toBeCloseTo(1, 5);
		expect(bandAverage(freq, SR, FFT, 6000, 16000)).toBe(0);
	});
});

describe('computeBands', () => {
	it('fills every band and clamps to 0..1', () => {
		const out = computeBands(new Uint8Array(FFT / 2).fill(255), SR, FFT, new Float32Array(BAND_COUNT));
		expect(Array.from(out)).toEqual(new Array(BAND_COUNT).fill(1));
	});
});

describe('log bin map', () => {
	const map = createLogBinMap(SR, FFT, 256);
	it('is monotonic with non-empty ranges inside the FFT', () => {
		for (let i = 0; i < 256; i++) {
			expect(map[i * 2 + 1]).toBeGreaterThan(map[i * 2]);
			expect(map[i * 2 + 1]).toBeLessThanOrEqual(FFT / 2);
			if (i > 0) expect(map[i * 2]).toBeGreaterThanOrEqual(map[(i - 1) * 2]);
		}
	});
	it('folds the peak of each range', () => {
		const src = new Uint8Array(FFT / 2);
		src[map[40 * 2]] = 200;
		const out = foldSpectrum(src, map, new Uint8Array(256));
		expect(out[40]).toBe(200);
	});
});
