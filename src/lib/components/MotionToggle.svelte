<script lang="ts">
	import { settings, type MotionMode } from '#lib/state/settings.svelte';

	const options: readonly { value: MotionMode; label: string }[] = [
		{ value: 'high', label: 'High' },
		{ value: 'low', label: 'Low' }
	];
</script>

<div class="motion" role="group" aria-labelledby="motion-label" aria-describedby="motion-help">
	<span class="label" id="motion-label">Motion</span>
	<div class="segmented" data-value={settings.motion}>
		<span class="thumb" aria-hidden="true"></span>
		{#each options as option (option.value)}
			<button
				type="button"
				class="option"
				aria-pressed={settings.motion === option.value}
				onclick={() => settings.setMotion(option.value)}
			>
				{option.label}
			</button>
		{/each}
	</div>
	{#if settings.systemReducedMotion}
		<span class="label os" aria-hidden="true">OS</span>
	{/if}
	<span id="motion-help" class="sr-only">
		High Motion runs the WebGL shader. Low Motion replaces it with a calm, static dial.
		{#if settings.systemReducedMotion}Your system requests reduced motion.{/if}
	</span>
</div>

<style>
	.motion {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.segmented {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 3px;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.05);
	}
	.thumb {
		position: absolute;
		inset: 3px auto 3px 3px;
		width: calc(50% - 3px);
		border-radius: 999px;
		background: var(--ink);
		transition: transform 0.7s var(--ease);
	}
	.segmented[data-value='low'] .thumb {
		transform: translateX(100%);
	}
	.option {
		position: relative;
		min-width: 56px;
		min-height: 32px;
		padding: 0 14px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		font-size: 13px;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--ink-2);
		transition: color 0.5s var(--ease);
	}
	.option[aria-pressed='true'] {
		color: var(--bg);
	}
	.option:not([aria-pressed='true']):hover {
		color: var(--ink);
	}
	.os {
		padding: 3px 6px;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
	}
	@media (max-width: 640px) {
		.motion > .label:first-child {
			display: none;
		}
	}
</style>
