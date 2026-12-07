<script lang="ts">
	import { onMount } from 'svelte';
	import { EASE_OUT_EXPO_CSS } from '#lib/motion/spring';
	import { visual } from '#lib/state/visual.svelte';

	const MIN_SECONDS = 1.6;
	const MAX_SECONDS = 6;

	let shown = $state(0);
	let phase = $state<'loading' | 'leaving' | 'gone'>('loading');
	let fontsReady = $state(false);

	function finish(): void {
		if (phase !== 'loading') return;
		phase = 'leaving';
		document.documentElement.dataset.ready = '';
		const root = document.documentElement;
		const reduced = root.dataset.motion === 'low';
		window.setTimeout(() => (phase = 'gone'), reduced ? 500 : 1500);
	}

	onMount(() => {
		void document.fonts.ready.then(() => (fontsReady = true));

		// Users who ask for reduced motion skip the choreography entirely.
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			shown = 100;
			finish();
			return;
		}

		const started = performance.now();
		let last = started;
		let raf = 0;
		const tick = (now: number): void => {
			const elapsed = (now - started) / 1000;
			const dt = (now - last) / 1000;
			last = now;
			const real =
				Math.min(elapsed / MIN_SECONDS, 1) * 0.2 + (fontsReady ? 0.4 : 0) + (visual.rendered ? 0.4 : 0);
			const target = elapsed > MAX_SECONDS ? 1 : real;
			// Ease toward the real progress so the counter never jumps.
			shown += (target * 100 - shown) * (1 - Math.exp(-dt * 5));
			if (shown > 99.4 && target >= 1) {
				shown = 100;
				finish();
				return;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
</script>

{#if phase !== 'gone'}
	<div
		class="intro"
		data-phase={phase}
		role="status"
		aria-label="Loading Lyra"
		style="--ease-curve: {EASE_OUT_EXPO_CSS}"
	>
		<div class="top">
			<span class="mark">Lyra</span>
			<button type="button" class="skip label" onclick={finish}>Skip</button>
		</div>

		<p class="counter display" aria-hidden="true">
			{Math.round(shown).toString().padStart(3, '0')}<em>%</em>
		</p>

		<div class="bottom">
			<span class="label">Tuning the room</span>
			<span class="bar" aria-hidden="true"><span class="fill" style="transform: scaleX({shown / 100})"></span></span>
			<span class="label">Spatial audio instrument</span>
		</div>
	</div>
{/if}

<style>
	.intro {
		position: fixed;
		inset: 0;
		z-index: 200;
		display: grid;
		grid-template-rows: auto 1fr auto;
		padding: 20px var(--gutter) var(--gutter);
		background: var(--bg);
		transition:
			clip-path 1.4s var(--ease-curve),
			opacity 0.5s var(--ease-curve);
		clip-path: inset(0 0 0 0);
	}
	.intro[data-phase='leaving'] {
		clip-path: inset(0 0 100% 0);
		pointer-events: none;
	}
	:global([data-motion='low']) .intro[data-phase='leaving'] {
		clip-path: inset(0 0 0 0);
		opacity: 0;
		transition-duration: 0.4s;
	}
	.top,
	.bottom {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.mark {
		font-size: 20px;
		font-weight: 600;
		letter-spacing: -0.04em;
	}
	.skip {
		min-height: 40px;
		padding: 0 14px;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: transparent;
		color: var(--ink-2);
		transition:
			color 0.4s var(--ease-curve),
			border-color 0.4s var(--ease-curve);
	}
	.skip:hover {
		color: var(--ink);
		border-color: var(--ink);
	}
	.counter {
		align-self: center;
		margin: 0;
		font-size: clamp(6rem, 24vw, 22rem);
		font-variant-numeric: tabular-nums;
		line-height: 0.8;
	}
	.counter em {
		font-size: 0.4em;
		margin-left: 0.06em;
		color: var(--accent);
	}
	.bar {
		flex: 1;
		height: 1px;
		margin: 0 24px;
		background: var(--line-strong);
	}
	.fill {
		display: block;
		height: 1px;
		background: var(--accent);
		transform-origin: 0 50%;
	}
	@media (max-width: 640px) {
		.bottom .label:last-child {
			display: none;
		}
	}
</style>
