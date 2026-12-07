import { describe, expect, it } from 'vitest';
import { Spring, SPRINGS } from './spring';

describe('Spring', () => {
	it('converges on its target without drifting', () => {
		const s = new Spring(0, SPRINGS.layout);
		s.target = 10;
		for (let i = 0; i < 240; i++) s.step(1 / 60);
		expect(s.value).toBeCloseTo(10, 2);
		expect(s.settled).toBe(true);
	});
	it('is frame-rate independent', () => {
		const a = new Spring(0, SPRINGS.camera);
		const b = new Spring(0, SPRINGS.camera);
		a.target = b.target = 1;
		for (let i = 0; i < 60; i++) a.step(1 / 60);
		for (let i = 0; i < 120; i++) b.step(1 / 120);
		expect(a.value).toBeCloseTo(b.value, 3);
	});
	it('snap resets velocity', () => {
		const s = new Spring(0, SPRINGS.magnet);
		s.target = 5;
		s.step(0.05);
		s.snap(2);
		expect(s.velocity).toBe(0);
		expect(s.value).toBe(2);
	});
});
