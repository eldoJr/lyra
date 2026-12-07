<script lang="ts">
	import { magnetic } from '#lib/motion/magnetic';
	import { audio } from '#lib/state/audio.svelte';
	import { settings } from '#lib/state/settings.svelte';
	import { visual } from '#lib/state/visual.svelte';
	import { formatClock } from '#lib/util/math';

	let { onreset }: { onreset: () => void } = $props();

	const live = $derived(audio.isLive);
	const fill = (value: number, min: number, max: number): string =>
		`${(((value - min) / (max - min)) * 100).toFixed(1)}%`;
	const canReset = $derived(settings.motion === 'high' && !visual.glUnavailable);
</script>

<div class="dock" role="group" aria-label="Playback controls" data-phase={live ? 'live' : 'idle'} inert={!live}>
	<button
		type="button"
		class="btn btn--solid play"
		use:magnetic
		aria-label={audio.isPlaying ? 'Pause' : 'Play'}
		onclick={() => audio.togglePause()}
	>
		<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
			{#if audio.isPlaying}
				<path d="M5 3h2.5v12H5zM10.5 3H13v12h-2.5z" fill="currentColor" />
			{:else}
				<path d="M5 3.2v11.6L14.6 9z" fill="currentColor" />
			{/if}
		</svg>
	</button>

	<div class="now">
		<span class="label">{audio.source === 'mic' ? 'Listening' : 'Now playing'}</span>
		<span class="track" title={audio.label}>{audio.label || '—'}</span>
	</div>

	<span class="time mono" aria-label="Elapsed time">{formatClock(audio.elapsed)}</span>

	<div class="sliders">
		<label class="slider">
			<span class="label">Volume <span class="mono">{Math.round(settings.volume * 100)}</span></span>
			<input
				type="range"
				min="0"
				max="1"
				step="0.01"
				value={settings.volume}
				style="--fill: {fill(settings.volume, 0, 1)}"
				disabled={audio.source === 'mic'}
				oninput={(e) => {
					settings.volume = e.currentTarget.valueAsNumber;
					audio.setVolume(settings.volume);
				}}
			/>
		</label>
		<label class="slider">
			<span class="label">Gain <span class="mono">{settings.sensitivity.toFixed(2)}×</span></span>
			<input
				type="range"
				min="0.4"
				max="2.4"
				step="0.05"
				value={settings.sensitivity}
				style="--fill: {fill(settings.sensitivity, 0.4, 2.4)}"
				oninput={(e) => (settings.sensitivity = e.currentTarget.valueAsNumber)}
			/>
		</label>
	</div>

	<div class="actions">
		{#if canReset}
			<button type="button" class="btn btn--icon" aria-label="Reset camera" onclick={onreset}>
				<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M2.5 8a5.5 5.5 0 1 0 1.8-4.07M2.5 2.5v3h3" stroke="currentColor" stroke-width="1.2" />
				</svg>
			</button>
		{/if}
		<button type="button" class="btn" onclick={() => audio.stop()}>Change source</button>
	</div>
</div>

<style>
	.dock {
		position: fixed;
		z-index: 3;
		left: 50%;
		bottom: calc(var(--gutter) + 44px);
		translate: -50% calc(var(--travel) * 28px);
		display: flex;
		align-items: center;
		gap: 20px;
		width: max-content;
		max-width: calc(100vw - var(--gutter) * 2);
		padding: 10px 12px 10px 10px;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: var(--surface);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.06),
			0 24px 48px -24px rgb(0 0 0 / 0.8);
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 0.8s var(--ease),
			translate 1.2s var(--ease);
	}
	.dock[data-phase='live'] {
		opacity: 1;
		translate: -50% 0;
		pointer-events: auto;
		transition-delay: 0.25s;
	}
	.play {
		width: 48px;
		height: 48px;
		padding: 0;
		flex: none;
	}
	.now {
		display: grid;
		gap: 3px;
		min-width: 0;
		width: 168px;
	}
	.track {
		font-size: 14px;
		font-weight: 500;
		letter-spacing: -0.02em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.time {
		font-size: 13px;
		color: var(--ink-2);
		min-width: 5ch;
	}
	.sliders {
		display: flex;
		gap: 20px;
		padding-left: 20px;
		border-left: 1px solid var(--line);
	}
	.slider {
		display: grid;
		gap: 0;
		width: 112px;
	}
	.slider .label {
		display: flex;
		justify-content: space-between;
	}
	.slider .mono {
		color: var(--ink);
		letter-spacing: 0;
	}
	input:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
	.actions {
		display: flex;
		gap: 8px;
		padding-left: 20px;
		border-left: 1px solid var(--line);
	}
	@media (max-width: 960px) {
		.dock {
			flex-wrap: wrap;
			justify-content: space-between;
			border-radius: 28px;
			gap: 12px 16px;
			width: calc(100vw - var(--gutter) * 2);
			padding: 12px;
		}
		.now {
			flex: 1;
			width: auto;
		}
		.sliders {
			order: 5;
			flex: 1 0 100%;
			padding: 8px 0 0;
			border-left: 0;
			border-top: 1px solid var(--line);
		}
		.slider {
			flex: 1;
			width: auto;
		}
		.actions {
			order: 4;
			padding-left: 0;
			border-left: 0;
		}
		.time {
			display: none;
		}
	}
</style>
