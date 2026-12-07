<script lang="ts">
	import { onMount } from 'svelte';
	import type { SourceKind } from '#lib/audio/engine';
	import Announcer from '#lib/components/Announcer.svelte';
	import Dock from '#lib/components/Dock.svelte';
	import DropOverlay from '#lib/components/DropOverlay.svelte';
	import Intro from '#lib/components/Intro.svelte';
	import Header from '#lib/components/Header.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Readout from '#lib/components/Readout.svelte';
	import SpectrumStrip from '#lib/components/SpectrumStrip.svelte';
	import Stage from '#lib/components/Stage.svelte';
	import type { OrbitControls } from '#lib/gl/orbit';
	import { audio } from '#lib/state/audio.svelte';
	import { loop } from '#lib/state/loop';
	import { settings } from '#lib/state/settings.svelte';

	let orbit = $state<OrbitControls>();
	let fileInput: HTMLInputElement;

	function pick(kind: SourceKind): void {
		if (kind === 'file') fileInput.click();
		else void audio.start(kind);
	}

	function openFile(file: File | undefined): void {
		if (!file) return;
		if (!file.type.startsWith('audio/') && !/\.(mp3|wav|flac|ogg|oga|m4a|aac|opus)$/i.test(file.name)) {
			audio.error = `“${file.name}” is not an audio file.`;
			return;
		}
		void audio.start('file', file);
	}

	function onInputChange(event: Event & { currentTarget: HTMLInputElement }): void {
		openFile(event.currentTarget.files?.[0]);
		event.currentTarget.value = '';
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
		const target = event.target as HTMLElement | null;
		const tag = target?.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
		const onControl = tag === 'BUTTON' || tag === 'A';

		switch (event.key) {
			case ' ':
				if (onControl || !audio.isLive) return;
				event.preventDefault();
				void audio.togglePause();
				break;
			case 'm':
			case 'M':
				settings.toggleMotion();
				break;
			case 'r':
			case 'R':
				orbit?.reset();
				break;
			case '1':
				settings.scene = 'planet';
				break;
			case '2':
				settings.scene = 'dome';
				break;
			case 'Escape':
				audio.stop();
				break;
		}
	}

	$effect(() => {
		audio.setVolume(settings.volume);
	});

	onMount(() => {
		const teardown = settings.init();
		loop.start();
		return () => {
			loop.stop();
			audio.engine.close();
			teardown();
		};
	});
</script>

<svelte:head>
	<title>Lyra — Hear the room</title>
	<meta
		name="description"
		content="Lyra is a spatial music visualizer. Turn a microphone, a track or a generative piece into a landscape you can orbit, with a Low Motion mode for comfort."
	/>
	<meta property="og:title" content="Lyra — Hear the room" />
	<meta property="og:description" content="A spatial music visualizer that reacts to ambient audio." />
	<meta property="og:type" content="website" />
	<noscript>
		<style>
			.rise {
				opacity: 1 !important;
				translate: none !important;
			}
			.intro {
				display: none !important;
			}
		</style>
	</noscript>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

<a class="skip-link" href="#title">Skip to content</a>

<Intro />
<Header />

<main class="main">
	<Stage bind:orbit />
	<Hero onpick={pick} />
	<Readout />
	<Dock onreset={() => orbit?.reset()} />
</main>

<SpectrumStrip />
<Announcer />
<DropOverlay onfile={openFile} />

<input
	bind:this={fileInput}
	class="sr-only"
	type="file"
	accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus"
	tabindex="-1"
	aria-label="Choose an audio file"
	onchange={onInputChange}
/>

<style>
	.main {
		display: contents;
	}
</style>
