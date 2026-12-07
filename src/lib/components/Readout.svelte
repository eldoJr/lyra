<script lang="ts">
	import { BANDS } from '#lib/audio/spectrum';
	import { audio } from '#lib/state/audio.svelte';
	import { settings } from '#lib/state/settings.svelte';
	import { visual } from '#lib/state/visual.svelte';
	import { toDegrees } from '#lib/util/math';

	const format = (hz: number): string => (hz >= 1000 ? `${hz / 1000}k` : String(hz));
	const percent = (value: number): string => String(Math.round(value * 100)).padStart(3, '0');
	const signed = (value: number): string => {
		const deg = toDegrees(((value % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
		return deg.toFixed(1).padStart(5, '0');
	};
</script>

<aside class="readout" aria-label="Frequency readout">
	<table>
		<caption class="label">
			<span>Spectrum</span>
			<span>{audio.isLive ? 'Signal' : 'No signal'}</span>
		</caption>
		<thead class="sr-only">
			<tr>
				<th scope="col">Band</th>
				<th scope="col">Range in hertz</th>
				<th scope="col">Level in percent</th>
			</tr>
		</thead>
		<tbody>
			{#each BANDS as band, i (band.id)}
				{@const value = visual.display[i] ?? 0}
				<tr class="rise" style="--i: {i + 3}">
					<th scope="row">
						<span class="name">{band.label}</span>
						<span class="range mono">{format(band.lo)}–{format(band.hi)} Hz</span>
					</th>
					<td class="value mono">{audio.isLive ? percent(value) : '—'}</td>
					<td class="meter" aria-hidden="true">
						<span
							class="fill"
							data-motion={settings.motion}
							style="transform: scaleX({value.toFixed(3)})"
						></span>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>

	{#if settings.motion === 'high' && !visual.glUnavailable}
		<dl class="camera mono rise" style="--i: 10">
			<div><dt class="label">Yaw</dt><dd>{signed(visual.camera.yaw)}°</dd></div>
			<div><dt class="label">Pitch</dt><dd>{toDegrees(visual.camera.pitch).toFixed(1).padStart(5, '0')}°</dd></div>
			<div><dt class="label">Dist</dt><dd>{visual.camera.distance.toFixed(2)}</dd></div>
		</dl>
	{/if}
</aside>

<style>
	.readout {
		position: fixed;
		z-index: 2;
		right: var(--gutter);
		top: 50%;
		width: 232px;
		translate: 0 -50%;
		pointer-events: none;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	caption {
		display: flex;
		justify-content: space-between;
		padding-bottom: 12px;
		border-bottom: 1px solid var(--line-strong);
	}
	tbody tr {
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-areas:
			'name value'
			'meter meter';
		align-items: baseline;
		padding: 11px 0 0;
	}
	th {
		grid-area: name;
		display: flex;
		flex-direction: column;
		gap: 2px;
		text-align: left;
		font-weight: 500;
	}
	.name {
		font-size: 13px;
		letter-spacing: -0.01em;
	}
	.range {
		font-size: 10.5px;
		color: var(--ink-3);
	}
	.value {
		grid-area: value;
		font-size: 13px;
		color: var(--ink);
		text-align: right;
	}
	.meter {
		grid-area: meter;
		display: block;
		height: 1px;
		margin-top: 9px;
		background: var(--line);
	}
	.fill {
		display: block;
		height: 1px;
		background: var(--accent);
		transform-origin: 0 50%;
		will-change: transform;
		transition: transform 90ms linear;
	}
	.fill[data-motion='low'] {
		transition-duration: 220ms;
	}
	tbody tr:last-child .meter {
		margin-bottom: 14px;
	}
	.camera {
		display: grid;
		grid-template-columns: repeat(3, auto);
		justify-content: space-between;
		margin: 0;
		padding-top: 12px;
		border-top: 1px solid var(--line-strong);
		font-size: 12px;
	}
	.camera dd {
		margin: 4px 0 0;
	}
	@media (max-width: 1040px), (max-height: 640px) {
		.readout {
			display: none;
		}
	}
</style>
