<script lang="ts">
	import type { SceneId } from '#lib/gl/types';
	import { settings } from '#lib/state/settings.svelte';
	import { visual } from '#lib/state/visual.svelte';

	const scenes: readonly { id: SceneId; index: string; label: string }[] = [
		{ id: 'planet', index: '01', label: 'Planet' },
		{ id: 'dome', index: '02', label: 'Dome' }
	];

	const unavailable = $derived(settings.motion === 'low' || visual.glUnavailable);
</script>

<div class="scenes" role="group" aria-label="Scene" data-disabled={unavailable}>
	{#each scenes as scene (scene.id)}
		<button
			type="button"
			class="scene"
			aria-pressed={settings.scene === scene.id}
			aria-disabled={unavailable}
			onclick={() => !unavailable && (settings.scene = scene.id)}
		>
			<span class="index mono" aria-hidden="true">{scene.index}</span>
			<span class="name">{scene.label}</span>
		</button>
	{/each}
</div>

<style>
	.scenes {
		display: flex;
		gap: 4px;
	}
	.scene {
		position: relative;
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
		min-height: 40px;
		padding: 0 12px;
		border: 0;
		background: transparent;
		color: var(--ink-3);
		font-size: 13px;
		font-weight: 500;
		letter-spacing: -0.01em;
		transition: color 0.5s var(--ease);
		align-items: center;
	}
	.scene::after {
		content: '';
		position: absolute;
		left: 12px;
		right: 12px;
		bottom: 6px;
		height: 1px;
		background: var(--accent);
		transform: scaleX(0);
		transform-origin: 0 50%;
		transition: transform 0.8s var(--ease);
	}
	.index {
		font-size: 10.5px;
	}
	.scene[aria-pressed='true'] {
		color: var(--ink);
	}
	.scene[aria-pressed='true'] .index {
		color: var(--accent);
	}
	.scene[aria-pressed='true']::after {
		transform: scaleX(1);
	}
	.scene:not([aria-pressed='true']):hover {
		color: var(--ink-2);
	}
	.scenes[data-disabled='true'] .scene {
		opacity: 0.4;
		cursor: not-allowed;
	}
</style>
