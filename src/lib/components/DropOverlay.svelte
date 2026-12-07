<script lang="ts">
	import { onMount } from 'svelte';

	let { onfile }: { onfile: (file: File) => void } = $props();

	let depth = 0;
	let active = $state(false);

	const hasFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') ?? false;

	onMount(() => {
		const enter = (event: DragEvent): void => {
			if (!hasFiles(event)) return;
			event.preventDefault();
			depth++;
			active = true;
		};
		const over = (event: DragEvent): void => {
			if (hasFiles(event)) event.preventDefault();
		};
		const leave = (event: DragEvent): void => {
			if (!hasFiles(event)) return;
			depth = Math.max(0, depth - 1);
			if (depth === 0) active = false;
		};
		const drop = (event: DragEvent): void => {
			if (!hasFiles(event)) return;
			event.preventDefault();
			depth = 0;
			active = false;
			const file = event.dataTransfer?.files[0];
			if (file) onfile(file);
		};
		window.addEventListener('dragenter', enter);
		window.addEventListener('dragover', over);
		window.addEventListener('dragleave', leave);
		window.addEventListener('drop', drop);
		return () => {
			window.removeEventListener('dragenter', enter);
			window.removeEventListener('dragover', over);
			window.removeEventListener('dragleave', leave);
			window.removeEventListener('drop', drop);
		};
	});
</script>

<div class="drop" data-active={active} aria-hidden="true">
	<div class="frame">
		<span class="label">Release to listen</span>
		<p class="display">Drop the <em>track.</em></p>
	</div>
</div>

<style>
	.drop {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: grid;
		padding: var(--gutter);
		background: color-mix(in srgb, var(--bg) 82%, transparent);
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.6s var(--ease);
	}
	.drop[data-active='true'] {
		opacity: 1;
	}
	.frame {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 20px;
		border: 1px dashed var(--line-strong);
		border-radius: 24px;
		scale: 0.985;
		transition: scale 1s var(--ease);
	}
	.drop[data-active='true'] .frame {
		scale: 1;
	}
	.display {
		margin: 0;
		font-size: clamp(3rem, 10vw, 8rem);
	}
</style>
