<script lang="ts">
	import type { SourceKind } from '#lib/audio/engine';
	import { audio } from '#lib/state/audio.svelte';
	import { visual } from '#lib/state/visual.svelte';
	import SourceList from './SourceList.svelte';

	let { onpick }: { onpick: (kind: SourceKind) => void } = $props();

	const live = $derived(audio.isLive);
</script>

<section class="hero" data-phase={live ? 'live' : 'idle'} aria-labelledby="title">
	<p class="label eyebrow rise" style="--i: 2">N°001 / Ambient, spatial, reactive</p>

	<div class="titlewrap rise" style="--i: 3">
		<h1 id="title" class="display title">Hear the<br /><em>room.</em></h1>
	</div>

	<div class="panel" inert={live}>
		<div class="slot rise" style="--i: 4">
			{#if audio.error}
				<p class="notice" role="alert">
					<span class="label">Could not start</span>
					<span class="message">{audio.error}</span>
					<button type="button" class="dismiss label" onclick={() => audio.dismissError()}>Dismiss</button>
				</p>
			{:else}
				<p class="lede">
					Lyra turns sound into a landscape you can orbit. Choose a source, then drag to turn,
					scroll to move closer.
				</p>
				{#if visual.glUnavailable}
					<p class="fallback label">WebGL2 unavailable. Showing the 2D dial.</p>
				{/if}
			{/if}
		</div>
		<SourceList {onpick} />
	</div>
</section>

<style>
	.hero {
		--row-h: 76px;
		--panel-h: calc(var(--row-h) * 3 + 1px + 104px);
		position: fixed;
		z-index: 2;
		left: var(--gutter);
		bottom: calc(var(--gutter) + 44px);
		width: min(600px, calc(100vw - var(--gutter) * 2));
		pointer-events: none;
	}
	.hero > .panel {
		pointer-events: auto;
	}
	.eyebrow {
		margin: 0 0 18px;
	}
	.titlewrap {
		margin: 0 0 clamp(20px, 3.5vh, 36px);
	}
	.title {
		margin: 0;
		font-size: clamp(3.4rem, min(11vw, 15vh), 9.5rem);
		transform-origin: 0 100%;
		transition:
			translate 1.3s var(--ease),
			scale 1.3s var(--ease),
			opacity 0.9s var(--ease);
	}
	.panel {
		transition:
			opacity 0.8s var(--ease),
			translate 1.2s var(--ease);
	}
	.slot {
		min-height: 104px;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 8px;
		padding-bottom: 20px;
	}
	.lede {
		margin: 0;
		max-width: 44ch;
		font-size: 15px;
		color: var(--ink-2);
		text-wrap: pretty;
	}
	.fallback {
		margin: 0;
		color: var(--accent);
	}
	.notice {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 4px 16px;
		margin: 0;
		padding: 12px 0 12px 14px;
		border-left: 1px solid var(--accent);
	}
	.notice .label {
		color: var(--accent);
	}
	.message {
		grid-column: 1;
		font-size: 14px;
		color: var(--ink);
	}
	.dismiss {
		grid-row: 1 / span 2;
		grid-column: 2;
		align-self: center;
		min-height: 40px;
		padding: 0 4px;
		border: 0;
		background: transparent;
		color: var(--ink-2);
		transition: color 0.4s var(--ease);
	}
	.dismiss:hover {
		color: var(--ink);
	}

	/* Live phase: the sources slide away, the title parks in the corner. */
	.hero[data-phase='live'] .panel {
		opacity: 0;
		translate: 0 calc(var(--travel) * 24px);
		pointer-events: none;
	}
	.hero[data-phase='live'] .eyebrow {
		opacity: 0;
	}
	.hero[data-phase='live'] .title {
		translate: 0 calc(var(--panel-h) - 4px);
		scale: 0.2;
	}

	@media (max-width: 1280px) {
		.hero[data-phase='live'] .title {
			opacity: 0;
		}
	}
	@media (max-width: 640px) {
		.hero {
			--row-h: 64px;
			--panel-h: calc(var(--row-h) * 3 + 1px + 88px);
			bottom: calc(var(--gutter) + 36px);
		}
		.title {
			font-size: clamp(3rem, 15vw, 5rem);
		}
		.slot {
			min-height: 88px;
		}
		.lede {
			font-size: 14px;
		}
	}
	@media (max-height: 700px) {
		.lede {
			display: none;
		}
		.slot {
			min-height: 0;
		}
	}
</style>
