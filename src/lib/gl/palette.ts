import type { Palette, RGB } from './types';

const FALLBACK: Palette = {
	deep: [0.165, 0.059, 0.031],
	mid: [1, 0.353, 0.173],
	hot: [1, 0.851, 0.659]
};

function parseColor(value: string, fallback: RGB): RGB {
	const hex = value.trim().replace('#', '');
	if (!/^[0-9a-f]{6}$/i.test(hex)) return fallback;
	const n = parseInt(hex, 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** CSS is the single source of truth for colour; the GPU reads it from there. */
export function readPalette(root: HTMLElement = document.documentElement): Palette {
	const style = getComputedStyle(root);
	return {
		deep: parseColor(style.getPropertyValue('--gl-deep'), FALLBACK.deep),
		mid: parseColor(style.getPropertyValue('--gl-mid'), FALLBACK.mid),
		hot: parseColor(style.getPropertyValue('--gl-hot'), FALLBACK.hot)
	};
}

export function toCss([r, g, b]: RGB, alpha = 1): string {
	return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${alpha})`;
}

export { FALLBACK as DEFAULT_PALETTE };
