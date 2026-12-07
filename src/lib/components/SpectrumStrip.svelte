<script lang="ts">
	import { onMount } from 'svelte';
	import { toCss } from '#lib/gl/palette';
	import { loop } from '#lib/state/loop';
	import { settings } from '#lib/state/settings.svelte';

	let canvas: HTMLCanvasElement;
	const HEIGHT = 44;

	onMount(() => {
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		let width = 1;
		let dpr = 1;

		const observer = new ResizeObserver(([entry]) => {
			dpr = Math.min(window.devicePixelRatio || 1, 2);
			width = entry.contentRect.width;
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(HEIGHT * dpr);
		});
		observer.observe(canvas);

		const stop = loop.subscribe(
			({ spectrum, palette }) => {
				ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
				ctx.clearRect(0, 0, width, HEIGHT);
				const count = Math.max(24, Math.floor(width / 7));
				const step = width / count;
				ctx.lineWidth = 1;
				for (let i = 0; i < count; i++) {
					const bin = Math.min(spectrum.length - 1, Math.floor((i / count) * spectrum.length));
					const m = spectrum[bin] / 255;
					const x = Math.round(i * step) + 0.5;
					ctx.strokeStyle = toCss(palette.mid, 0.18 + m * 0.82);
					ctx.beginPath();
					ctx.moveTo(x, HEIGHT);
					ctx.lineTo(x, HEIGHT - 3 - m * (HEIGHT - 6));
					ctx.stroke();
				}
			},
			() => (settings.motion === 'low' ? 15 : 60)
		);

		return () => {
			stop();
			observer.disconnect();
		};
	});
</script>

<canvas bind:this={canvas} class="strip" aria-hidden="true"></canvas>

<style>
	.strip {
		position: fixed;
		z-index: 1;
		inset: auto 0 0 0;
		width: 100%;
		height: 44px;
		pointer-events: none;
		mask-image: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
	}
</style>
