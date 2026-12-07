<script lang="ts">
	import { onMount } from 'svelte';
	import { CanvasRenderer } from '#lib/gl/canvas-renderer';
	import { OrbitControls } from '#lib/gl/orbit';
	import type { VisualRenderer } from '#lib/gl/types';
	import { WebGLRenderer } from '#lib/gl/webgl-renderer';
	import { SPRINGS, Spring } from '#lib/motion/spring';
	import { audio } from '#lib/state/audio.svelte';
	import { loop } from '#lib/state/loop';
	import { settings } from '#lib/state/settings.svelte';
	import { visual } from '#lib/state/visual.svelte';

	type Mode = 'webgl2' | 'canvas2d';

	let { orbit = $bindable() }: { orbit?: OrbitControls } = $props();

	const controls = new OrbitControls();
	orbit = controls;

	let host: HTMLDivElement;
	let contextLost = $state(false);

	const mode: Mode = $derived(
		settings.motion === 'low' || visual.glUnavailable ? 'canvas2d' : 'webgl2'
	);

	const shift = new Spring(0, SPRINGS.layout);
	const lift = new Spring(0, SPRINGS.layout);
	let placed = false;

	function place(width: number, height: number): void {
		const wide = width / height > 1.15;
		const live = audio.isLive;
		const dome = settings.scene === 'dome';
		shift.target = dome ? 0 : wide ? (live ? 0.12 : 0.2) : 0;
		lift.target = dome ? 0 : wide ? 0 : live ? 0.06 : 0.2;
		if (!placed) {
			shift.snap(shift.target);
			lift.snap(lift.target);
			placed = true;
		}
	}

	function drive(canvas: HTMLCanvasElement, active: Mode) {
		let renderer: VisualRenderer;
		try {
			renderer =
				active === 'webgl2'
					? new WebGLRenderer(canvas, {
							onContextLost: () => (contextLost = true),
							onContextRestored: () => (contextLost = false)
						})
					: new CanvasRenderer(canvas);
		} catch {
			if (active === 'webgl2') visual.glUnavailable = true;
			return {};
		}

		const container = canvas.parentElement ?? document.body;
		const measure = (): void => {
			const { width, height } = container.getBoundingClientRect();
			renderer.resize(width, height, window.devicePixelRatio || 1);
			place(width, height);
		};
		const observer = new ResizeObserver(measure);
		observer.observe(container);
		measure();

		let cameraClock = 0;
		const unsubscribe = loop.subscribe(
			(frame) => {
				const dt = frame.dt;
				const pose = controls.step(dt);
				renderer.render(frame, {
					...pose,
					scene: settings.scene,
					shift: shift.step(dt),
					lift: lift.step(dt)
				});
				if (!visual.rendered) visual.rendered = true;
				cameraClock += dt;
				if (cameraClock > 0.1) {
					cameraClock = 0;
					visual.camera = pose;
				}
			},
			() => (active === 'webgl2' ? 240 : 24)
		);

		return {
			destroy() {
				unsubscribe();
				observer.disconnect();
				renderer.dispose();
				contextLost = false;
			}
		};
	}

	$effect(() => {
		// Re-place the subject when playback starts or stops.
		void audio.isLive;
		void settings.scene;
		const { width, height } = host.getBoundingClientRect();
		place(width, height);
	});

	onMount(() => controls.attach(host));
</script>

<!-- The stage is a keyboard-operated application surface (orbit/zoom), so it must be focusable. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	class="stage"
	bind:this={host}
	role="application"
	aria-roledescription="3D visualizer"
	aria-label="Audio visualizer"
	aria-describedby="stage-hint"
	tabindex={mode === 'webgl2' ? 0 : -1}
	data-mode={mode}
>
	{#key mode}
		<canvas use:drive={mode} class="canvas" aria-hidden="true"></canvas>
	{/key}

	<p id="stage-hint" class="sr-only">
		{#if mode === 'webgl2'}
			Drag or use the arrow keys to orbit. Scroll or press plus and minus to zoom. Press 0 to reset the view.
		{:else}
			Low Motion is on. The visualizer shows a static dial.
		{/if}
	</p>

	{#if contextLost}
		<div class="restoring" role="status">
			<span class="spinner" aria-hidden="true"></span>
			<span class="label">Restoring GPU context</span>
		</div>
	{/if}
</div>

<style>
	.stage {
		position: fixed;
		inset: 0;
		z-index: 0;
		touch-action: none;
		cursor: grab;
		outline-offset: -6px;
	}
	.stage:active {
		cursor: grabbing;
	}
	.stage[data-mode='canvas2d'] {
		cursor: default;
	}
	.canvas {
		display: block;
		width: 100%;
		height: 100%;
		animation: fade-in 1.6s var(--ease) both;
	}
	.restoring {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		background: color-mix(in srgb, var(--bg) 80%, transparent);
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
</style>
