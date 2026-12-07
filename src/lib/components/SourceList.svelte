<script lang="ts">
	import type { SourceKind } from '#lib/audio/engine';
	import { audio } from '#lib/state/audio.svelte';

	let { onpick }: { onpick: (kind: SourceKind) => void } = $props();

	const sources: readonly { kind: SourceKind; title: string; blurb: string; meta: string }[] = [
		{ kind: 'demo', title: 'Generative demo', blurb: 'A self-playing ambient piece. No permissions.', meta: 'Instant' },
		{ kind: 'mic', title: 'Microphone', blurb: 'Listen to the room. Audio never leaves this device.', meta: 'Permission' },
		{ kind: 'file', title: 'Upload a track', blurb: 'MP3, WAV, FLAC, OGG or M4A. Or drop one anywhere.', meta: 'Local file' }
	];

	const busy = $derived(audio.status === 'requesting');
</script>

<ul class="sources">
	{#each sources as source, i (source.kind)}
		{@const loading = audio.requesting === source.kind}
		<li class="rise" style="--i: {i + 4}">
			<button
				type="button"
				class="source"
				aria-disabled={busy}
				data-loading={loading}
				data-dim={busy && !loading}
				onclick={() => !busy && onpick(source.kind)}
			>
				<span class="index mono" aria-hidden="true">0{i + 1}</span>
				<span class="copy">
					<span class="title">{source.title}</span>
					<span class="blurb">
						{#if loading}
							{source.kind === 'mic' ? 'Waiting for permission…' : source.kind === 'file' ? 'Decoding…' : 'Starting…'}
						{:else}
							{source.blurb}
						{/if}
					</span>
				</span>
				<span class="meta label">{source.meta}</span>
				<span class="glyph" aria-hidden="true">
					{#if loading}
						<span class="spinner"></span>
					{:else}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.2" />
						</svg>
					{/if}
				</span>
			</button>
		</li>
	{/each}
</ul>

<style>
	.sources {
		display: block;
		margin: 0;
		padding: 0;
		list-style: none;
		border-bottom: 1px solid var(--line-strong);
	}
	li {
		border-top: 1px solid var(--line-strong);
	}
	.source {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: 36px 1fr auto 28px;
		align-items: center;
		gap: 12px;
		width: 100%;
		height: var(--row-h, 76px);
		padding: 0 4px;
		border: 0;
		background: transparent;
		text-align: left;
		overflow: hidden;
		transition: opacity 0.6s var(--ease);
	}
	.source::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: linear-gradient(to right, rgb(242 239 232 / 0.08), rgb(242 239 232 / 0));
		transform: scaleX(0);
		transform-origin: 0 50%;
		transition: transform 0.9s var(--ease);
	}
	.source[data-dim='true'] {
		opacity: 0.4;
	}
	.source[aria-disabled='true'] {
		cursor: progress;
	}
	.index {
		font-size: 11px;
		color: var(--ink-3);
		transition: color 0.5s var(--ease);
	}
	.copy {
		display: grid;
		gap: 3px;
		min-width: 0;
		transition: translate 0.8s var(--ease);
	}
	.title {
		font-size: 22px;
		font-weight: 500;
		letter-spacing: -0.035em;
		line-height: 1.1;
	}
	.blurb {
		font-size: 13px;
		color: var(--ink-2);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.glyph {
		display: grid;
		place-items: center;
		color: var(--ink-2);
		transition:
			translate 0.8s var(--ease),
			color 0.5s var(--ease);
	}
	@media (hover: hover) {
		.source:not([aria-disabled='true']):hover::before {
			transform: scaleX(1);
		}
		.source:not([aria-disabled='true']):hover .copy {
			translate: calc(var(--travel) * 6px) 0;
		}
		.source:not([aria-disabled='true']):hover .glyph {
			translate: calc(var(--travel) * 4px) 0;
			color: var(--accent);
		}
		.source:not([aria-disabled='true']):hover .index {
			color: var(--accent);
		}
	}
	.source:focus-visible {
		outline-offset: -2px;
	}
	.source:focus-visible::before {
		transform: scaleX(1);
	}
	@media (max-width: 640px) {
		.meta {
			display: none;
		}
		.source {
			grid-template-columns: 28px 1fr 24px;
		}
		.title {
			font-size: 19px;
		}
	}
</style>
