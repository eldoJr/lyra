import { toCss } from './palette';
import type { FrameData, ViewState, VisualRenderer } from './types';

const TAU = Math.PI * 2;
const TICKS = 180;

/**
 * Static, calm instrument dial drawn with Canvas 2D. Used in Low Motion
 * mode (the shader is switched off) and when WebGL2 is unavailable.
 * No camera, no drift: only magnitudes change.
 */
export class CanvasRenderer implements VisualRenderer {
	readonly kind = 'canvas2d' as const;

	readonly #canvas: HTMLCanvasElement;
	readonly #ctx: CanvasRenderingContext2D;
	#width = 1;
	#height = 1;
	#dpr = 1;

	constructor(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext('2d', { alpha: false });
		if (!ctx) throw new Error('Canvas 2D is not available.');
		this.#canvas = canvas;
		this.#ctx = ctx;
	}

	resize(cssWidth: number, cssHeight: number, dpr: number): void {
		this.#width = Math.max(1, cssWidth);
		this.#height = Math.max(1, cssHeight);
		this.#dpr = Math.min(dpr, 2);
		this.#canvas.width = Math.round(this.#width * this.#dpr);
		this.#canvas.height = Math.round(this.#height * this.#dpr);
	}

	render(frame: FrameData, view: ViewState): void {
		const ctx = this.#ctx;
		const { palette, spectrum, waveform } = frame;
		const w = this.#width;
		const h = this.#height;

		ctx.setTransform(this.#dpr, 0, 0, this.#dpr, 0, 0);
		ctx.fillStyle = toCss([palette.deep[0] * 0.2, palette.deep[1] * 0.2, palette.deep[2] * 0.2]);
		ctx.fillRect(0, 0, w, h);

		const cx = w / 2 + view.shift * h;
		const cy = h / 2 - view.lift * h;
		const r0 = Math.min(w, h) * 0.2;
		const reach = r0 * 1.15;

		// Hairline guide circles
		ctx.lineWidth = 1;
		ctx.strokeStyle = toCss(palette.hot, 0.16);
		for (const k of [1, 1.55, 2.2]) {
			ctx.beginPath();
			ctx.arc(cx, cy, r0 * k, 0, TAU);
			ctx.stroke();
		}

		// Radial spectrum, mirrored so it reads as a symmetric dial
		ctx.lineCap = 'butt';
		for (let i = 0; i < TICKS; i++) {
			const side = i < TICKS / 2 ? i : TICKS - 1 - i;
			const bin = Math.floor((side / (TICKS / 2)) * (spectrum.length - 1));
			const magnitude = spectrum[bin] / 255;
			const angle = (i / TICKS) * TAU - Math.PI / 2;
			const inner = r0;
			const outer = r0 + 3 + magnitude * reach;
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			ctx.strokeStyle = toCss(palette.mid, 0.28 + magnitude * 0.72);
			ctx.beginPath();
			ctx.moveTo(cx + cos * inner, cy + sin * inner);
			ctx.lineTo(cx + cos * outer, cy + sin * outer);
			ctx.stroke();
		}

		// Oscilloscope trace through the centre
		const span = r0 * 1.7;
		ctx.strokeStyle = toCss(palette.hot, 0.85);
		ctx.beginPath();
		const points = 128;
		for (let i = 0; i < points; i++) {
			const sample = (waveform[Math.floor((i / (points - 1)) * (waveform.length - 1))] - 128) / 128;
			const x = cx - span / 2 + (i / (points - 1)) * span;
			const y = cy + sample * r0 * 0.42;
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.stroke();
	}

	dispose(): void {
		this.#ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
	}
}
