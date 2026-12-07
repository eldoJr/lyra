import { AudioEngine, AudioEngineError, type SourceKind } from '#lib/audio/engine';

export type AudioStatus = 'idle' | 'requesting' | 'live' | 'paused';

const SOURCE_LABEL: Record<SourceKind, string> = {
	demo: 'Generative demo',
	mic: 'Microphone',
	file: 'Uploaded track'
};

class AudioStore {
	readonly engine = new AudioEngine();

	status = $state<AudioStatus>('idle');
	source = $state<SourceKind | null>(null);
	requesting = $state<SourceKind | null>(null);
	label = $state('');
	error = $state<string | null>(null);
	/** Text for the polite live region. */
	announcement = $state('');
	elapsed = $state(0);

	isLive = $derived(this.status === 'live' || this.status === 'paused');
	isPlaying = $derived(this.status === 'live');
	canScrub = $derived(this.source === 'file');

	async start(kind: SourceKind, file?: File): Promise<void> {
		if (this.status === 'requesting') return;
		const previous = { status: this.status, source: this.source, label: this.label };
		this.status = 'requesting';
		this.requesting = kind;
		this.error = null;
		try {
			await this.engine.open(kind, file);
			this.source = kind;
			this.label = kind === 'file' && file ? file.name : SOURCE_LABEL[kind];
			this.status = 'live';
			this.engine.setVolume(this.#volume);
			this.announcement = `${this.label} is now playing.`;
		} catch (error) {
			const message =
				error instanceof AudioEngineError ? error.message : 'Something went wrong opening that source.';
			this.error = message;
			this.announcement = message;
			this.source = previous.source;
			this.label = previous.label;
			this.status = 'idle';
		} finally {
			this.requesting = null;
		}
	}

	async togglePause(): Promise<void> {
		if (!this.isLive) return;
		if (this.status === 'live') {
			await this.engine.pause();
			this.status = 'paused';
			this.announcement = 'Paused.';
		} else {
			await this.engine.resume();
			this.status = 'live';
			this.announcement = 'Playing.';
		}
	}

	stop(): void {
		if (!this.isLive) return;
		this.engine.close();
		this.status = 'idle';
		this.source = null;
		this.label = '';
		this.elapsed = 0;
		this.announcement = 'Stopped. Choose a source to continue.';
	}

	dismissError(): void {
		this.error = null;
	}

	#volume = 0.8;

	setVolume(volume: number): void {
		this.#volume = volume;
		this.engine.setVolume(volume);
	}

	syncClock(): void {
		if (this.isLive) this.elapsed = this.engine.position;
	}
}

export const audio = new AudioStore();
