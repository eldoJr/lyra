import { createDemoSource } from './demo';

export type SourceKind = 'demo' | 'mic' | 'file';

export type AudioErrorCode = 'unsupported' | 'denied' | 'no-device' | 'decode' | 'unknown';

export class AudioEngineError extends Error {
	readonly code: AudioErrorCode;
	constructor(code: AudioErrorCode, message: string) {
		super(message);
		this.name = 'AudioEngineError';
		this.code = code;
	}
}

export const FFT_SIZE = 2048;

/**
 * Thin wrapper over the Web Audio graph:
 *   source -> analyser -> output(gain) -> destination
 * The microphone is analysed but never routed to the speakers (no feedback).
 */
export class AudioEngine {
	#ctx: AudioContext | null = null;
	#analyser: AnalyserNode | null = null;
	#output: GainNode | null = null;
	#teardown: (() => void) | null = null;
	#media: HTMLAudioElement | null = null;
	#startedAt = 0;
	#volume = 0.8;


	get sampleRate(): number {
		return this.#ctx?.sampleRate ?? 48000;
	}

	get binCount(): number {
		return FFT_SIZE / 2;
	}

	get isOpen(): boolean {
		return this.#teardown !== null;
	}

	/** Seconds of audible playback since the source opened. */
	get position(): number {
		if (this.#media) return this.#media.currentTime;
		return this.#ctx && this.isOpen ? Math.max(0, this.#ctx.currentTime - this.#startedAt) : 0;
	}

	get duration(): number | null {
		const d = this.#media?.duration;
		return d && Number.isFinite(d) ? d : null;
	}

	#ensureContext(): AudioContext {
		if (this.#ctx) return this.#ctx;
		const Ctor: typeof AudioContext | undefined =
			window.AudioContext ??
			(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!Ctor) throw new AudioEngineError('unsupported', 'Web Audio is not supported in this browser.');

		const ctx = new Ctor({ latencyHint: 'interactive' });
		const analyser = ctx.createAnalyser();
		analyser.fftSize = FFT_SIZE;
		analyser.smoothingTimeConstant = 0.55;
		analyser.minDecibels = -92;
		analyser.maxDecibels = -18;
		const output = ctx.createGain();
		output.gain.value = this.#volume;
		output.connect(ctx.destination);

		this.#ctx = ctx;
		this.#analyser = analyser;
		this.#output = output;
		return ctx;
	}

	/** Must be called from a user gesture. Replaces any open source. */
	async open(kind: SourceKind, file?: File): Promise<void> {
		this.close();
		const ctx = this.#ensureContext();
		const analyser = this.#analyser!;
		const output = this.#output!;
		if (ctx.state === 'suspended') await ctx.resume();

		analyser.disconnect();
		if (kind !== 'mic') analyser.connect(output);

		let teardown: () => void;
		switch (kind) {
			case 'demo': {
				const stop = createDemoSource(ctx, analyser);
				teardown = stop;
				break;
			}
			case 'mic':
				teardown = await this.#openMic(ctx, analyser);
				break;
			case 'file':
				if (!file) throw new AudioEngineError('decode', 'No file was provided.');
				teardown = await this.#openFile(ctx, analyser, file);
				break;
		}
		this.#teardown = teardown;
		this.#startedAt = ctx.currentTime;
	}

	async #openMic(ctx: AudioContext, analyser: AnalyserNode): Promise<() => void> {
		if (!navigator.mediaDevices?.getUserMedia) {
			throw new AudioEngineError('unsupported', 'Microphone access is not available here.');
		}
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
			});
		} catch (error) {
			const name = error instanceof DOMException ? error.name : '';
			if (name === 'NotAllowedError' || name === 'SecurityError') {
				throw new AudioEngineError('denied', 'Microphone permission was declined.');
			}
			if (name === 'NotFoundError' || name === 'OverconstrainedError') {
				throw new AudioEngineError('no-device', 'No microphone was found.');
			}
			throw new AudioEngineError('unknown', 'The microphone could not be opened.');
		}
		const node = ctx.createMediaStreamSource(stream);
		node.connect(analyser);
		return () => {
			node.disconnect();
			for (const track of stream.getTracks()) track.stop();
		};
	}

	async #openFile(ctx: AudioContext, analyser: AnalyserNode, file: File): Promise<() => void> {
		const url = URL.createObjectURL(file);
		const element = new Audio();
		element.preload = 'auto';
		element.loop = true;
		element.src = url;

		const release = (): void => {
			element.pause();
			element.removeAttribute('src');
			element.load();
			URL.revokeObjectURL(url);
		};

		try {
			await new Promise<void>((resolve, reject) => {
				element.addEventListener('canplay', () => resolve(), { once: true });
				element.addEventListener(
					'error',
					() => reject(new AudioEngineError('decode', `“${file.name}” could not be decoded.`)),
					{ once: true }
				);
			});
			const node = ctx.createMediaElementSource(element);
			node.connect(analyser);
			await element.play();
			this.#media = element;
			return () => {
				node.disconnect();
				release();
				this.#media = null;
			};
		} catch (error) {
			release();
			if (error instanceof AudioEngineError) throw error;
			throw new AudioEngineError('decode', `“${file.name}” could not be played.`);
		}
	}

	async pause(): Promise<void> {
		if (this.#media) this.#media.pause();
		else await this.#ctx?.suspend();
	}

	async resume(): Promise<void> {
		if (this.#media) await this.#media.play();
		else await this.#ctx?.resume();
	}

	setVolume(volume: number): void {
		this.#volume = volume;
		if (this.#output && this.#ctx) {
			this.#output.gain.setTargetAtTime(volume, this.#ctx.currentTime, 0.03);
		}
	}

	readFrequency(out: Uint8Array<ArrayBuffer>): boolean {
		if (!this.#analyser || !this.isOpen) return false;
		this.#analyser.getByteFrequencyData(out);
		return true;
	}

	readWaveform(out: Uint8Array<ArrayBuffer>): boolean {
		if (!this.#analyser || !this.isOpen) return false;
		this.#analyser.getByteTimeDomainData(out);
		return true;
	}

	close(): void {
		this.#teardown?.();
		this.#teardown = null;
		this.#media = null;
		if (this.#ctx?.state === 'suspended') void this.#ctx.resume();
	}
}
