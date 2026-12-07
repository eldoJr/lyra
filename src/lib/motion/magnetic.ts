import { SPRINGS, Spring } from './spring';

const REACH = 12;

/**
 * Pulls an element a few pixels toward the pointer on a spring, then lets
 * it settle home. Uses the individual `translate` property so it stays on
 * the compositor. Disabled in Low Motion.
 */
export function magnetic(node: HTMLElement, strength = 0.3): { destroy(): void } {
	const x = new Spring(0, SPRINGS.magnet);
	const y = new Spring(0, SPRINGS.magnet);
	let raf = 0;
	let last = 0;

	const frame = (now: number): void => {
		const dt = (now - last) / 1000;
		last = now;
		node.style.translate = `${x.step(dt).toFixed(2)}px ${y.step(dt).toFixed(2)}px`;
		if (x.settled && y.settled) {
			x.snap(x.target);
			y.snap(y.target);
			node.style.translate = x.target === 0 && y.target === 0 ? '' : node.style.translate;
			raf = 0;
			return;
		}
		raf = requestAnimationFrame(frame);
	};

	const wake = (): void => {
		if (raf) return;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};

	const move = (event: PointerEvent): void => {
		if (event.pointerType !== 'mouse' || document.documentElement.dataset.motion === 'low') return;
		const rect = node.getBoundingClientRect();
		const dx = event.clientX - (rect.left + rect.width / 2);
		const dy = event.clientY - (rect.top + rect.height / 2);
		x.target = Math.max(-REACH, Math.min(REACH, dx * strength));
		y.target = Math.max(-REACH, Math.min(REACH, dy * strength));
		wake();
	};

	const leave = (): void => {
		x.target = 0;
		y.target = 0;
		wake();
	};

	node.addEventListener('pointermove', move);
	node.addEventListener('pointerleave', leave);
	return {
		destroy() {
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerleave', leave);
			cancelAnimationFrame(raf);
			node.style.translate = '';
		}
	};
}
