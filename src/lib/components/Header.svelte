<script lang="ts">
	import { audio } from '#lib/state/audio.svelte';
	import MotionToggle from './MotionToggle.svelte';
	import SceneSwitch from './SceneSwitch.svelte';
	import ThemePicker from './ThemePicker.svelte';

	const rate = $derived((audio.engine.sampleRate / 1000).toFixed(1));
</script>

<header class="header">
	<a class="brand rise" style="--i: 0" href="/" aria-label="Lyra, home">
		<svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
			<circle cx="11" cy="11" r="9.5" stroke="currentColor" stroke-width="1" />
			<path d="M1.5 11h19" stroke="var(--accent)" stroke-width="1" />
			<ellipse cx="11" cy="11" rx="4" ry="9.5" stroke="currentColor" stroke-width="1" opacity="0.5" />
		</svg>
		<span class="wordmark">Lyra</span>
		<span class="label tagline">Spatial audio instrument</span>
	</a>

	<div class="center rise" style="--i: 1">
	<SceneSwitch />
	<p class="status mono" aria-live="off">
		<span class="dot" data-state={audio.status} aria-hidden="true"></span>
		{#if audio.isLive}
			<span>{audio.isPlaying ? 'Live' : 'Paused'}</span>
			<span class="sep" aria-hidden="true">/</span>
			<span>{rate} kHz</span>
		{:else if audio.status === 'requesting'}
			<span>Opening</span>
		{:else}
			<span>Standby</span>
		{/if}
	</p>
	</div>

	<div class="controls rise" style="--i: 2">
		<ThemePicker />
		<MotionToggle />
	</div>
</header>

<style>
	.header {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 16px;
		padding: 18px var(--gutter);
		border-bottom: 1px solid var(--line);
		pointer-events: none;
	}
	.header > * {
		pointer-events: auto;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		justify-self: start;
		color: var(--ink);
		text-decoration: none;
	}
	.wordmark {
		font-size: 20px;
		font-weight: 600;
		letter-spacing: -0.04em;
		line-height: 1;
	}
	.tagline {
		padding-left: 12px;
		margin-left: 2px;
		border-left: 1px solid var(--line-strong);
	}
	.center {
		display: flex;
		align-items: center;
		gap: 20px;
	}
	.status {
		display: inline-flex;
		min-width: 12ch;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 12px;
		color: var(--ink-2);
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.sep {
		color: var(--ink-3);
	}
	.dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		border: 1px solid var(--ink-3);
		transition:
			background-color 0.6s var(--ease),
			border-color 0.6s var(--ease);
	}
	.dot[data-state='live'] {
		background: var(--accent);
		border-color: var(--accent);
		@media (prefers-reduced-motion: no-preference) {
			animation: breathe 2.4s ease-in-out infinite;
		}
	}
	.dot[data-state='paused'] {
		background: var(--ink-3);
	}
	.dot[data-state='requesting'] {
		border-color: var(--accent);
	}
	.controls {
		display: flex;
		align-items: center;
		gap: 20px;
		justify-self: end;
	}
	@keyframes breathe {
		50% {
			opacity: 0.35;
		}
	}
	@media (max-width: 860px) {
		.tagline {
			display: none;
		}
	}
	@media (max-width: 1100px) {
		.status {
			display: none;
		}
	}
	@media (max-width: 760px) {
		.header {
			grid-template-columns: 1fr auto;
		}
		.center {
			display: none;
		}
	}
</style>
