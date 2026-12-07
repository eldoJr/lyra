<script lang="ts">
	import { THEMES, settings } from '#lib/state/settings.svelte';

	const swatches: Record<string, string> = {
		ember: '#ff5a2c',
		glacier: '#7fd0ff',
		orchid: '#c3a2ff'
	};
</script>

<fieldset class="theme">
	<legend class="sr-only">Colour theme</legend>
	{#each THEMES as theme (theme.id)}
		<label class="option">
			<input
				class="sr-only"
				type="radio"
				name="theme"
				value={theme.id}
				checked={settings.theme === theme.id}
				onchange={() => (settings.theme = theme.id)}
			/>
			<span class="swatch" style="--swatch: {swatches[theme.id]}"></span>
			<span class="sr-only">{theme.label}</span>
		</label>
	{/each}
</fieldset>

<style>
	.theme {
		display: flex;
		gap: 2px;
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}
	.option {
		display: grid;
		place-items: center;
		width: 28px;
		height: 40px;
		cursor: pointer;
	}
	.swatch {
		position: relative;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--swatch);
		transition: scale 0.6s var(--ease);
	}
	.swatch::after {
		content: '';
		position: absolute;
		inset: -5px;
		border: 1px solid var(--ink);
		border-radius: 50%;
		opacity: 0;
		scale: 0.6;
		transition:
			opacity 0.5s var(--ease),
			scale 0.7s var(--ease);
	}
	.option:hover .swatch {
		scale: 1.25;
	}
	input:checked + .swatch::after {
		opacity: 1;
		scale: 1;
	}
	input:focus-visible + .swatch::after {
		opacity: 1;
		scale: 1;
		border-color: var(--accent);
		border-width: 2px;
	}
</style>
