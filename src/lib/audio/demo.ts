/**
 * A self-playing ambient piece built from raw Web Audio nodes, so the
 * instrument has something to react to before any permission is granted.
 * Deterministic: the same seed always plays the same piece.
 */

const BPM = 78;
const BEAT = 60 / BPM;
const STEP = BEAT / 4; // sixteenth note
const BAR_STEPS = 16;
const CHORD_BARS = 2;
const LOOKAHEAD = 0.14;
const TICK_MS = 30;

/** Am9, Fmaj9, Cmaj9, G6/9 as MIDI notes. */
const CHORDS: readonly (readonly number[])[] = [
	[45, 57, 60, 64, 67, 71],
	[41, 53, 57, 60, 64, 67],
	[48, 55, 59, 62, 64, 71],
	[43, 55, 59, 62, 64, 69]
];

const midiToHz = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

function createRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

function createImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
	const length = Math.floor(ctx.sampleRate * seconds);
	const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
	const random = createRandom(7);
	for (let channel = 0; channel < 2; channel++) {
		const data = buffer.getChannelData(channel);
		for (let i = 0; i < length; i++) {
			data[i] = (random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
		}
	}
	return buffer;
}

function createNoise(ctx: AudioContext, seconds: number): AudioBuffer {
	const length = Math.floor(ctx.sampleRate * seconds);
	const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
	const random = createRandom(31);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
	return buffer;
}

export function createDemoSource(ctx: AudioContext, destination: AudioNode): () => void {
	const random = createRandom(2024);
	const live = new Set<AudioScheduledSourceNode>();

	const bus = ctx.createGain();
	bus.gain.value = 0.72;
	bus.connect(destination);

	const reverb = ctx.createConvolver();
	reverb.buffer = createImpulse(ctx, 3.2);
	const wet = ctx.createGain();
	wet.gain.value = 0.38;
	reverb.connect(wet).connect(bus);

	const dry = ctx.createGain();
	dry.connect(bus);
	dry.connect(reverb);

	const noise = createNoise(ctx, 0.5);

	const track = (node: AudioScheduledSourceNode, end: number): void => {
		live.add(node);
		node.addEventListener('ended', () => live.delete(node), { once: true });
		node.stop(end);
	};

	const pad = (notes: readonly number[], at: number, length: number): void => {
		for (const note of notes) {
			const filter = ctx.createBiquadFilter();
			filter.type = 'lowpass';
			filter.frequency.setValueAtTime(500, at);
			filter.frequency.linearRampToValueAtTime(1500, at + length * 0.55);
			filter.frequency.linearRampToValueAtTime(600, at + length);
			filter.Q.value = 0.6;

			const env = ctx.createGain();
			env.gain.setValueAtTime(0, at);
			env.gain.linearRampToValueAtTime(0.05, at + 1.8);
			env.gain.setValueAtTime(0.05, at + length - 0.4);
			env.gain.linearRampToValueAtTime(0, at + length + 2.4);

			filter.connect(env).connect(dry);
			for (const detune of [-7, 7]) {
				const osc = ctx.createOscillator();
				osc.type = 'sawtooth';
				osc.frequency.value = midiToHz(note);
				osc.detune.value = detune;
				osc.connect(filter);
				osc.start(at);
				track(osc, at + length + 2.5);
			}
		}
	};

	const kick = (at: number, level: number): void => {
		const osc = ctx.createOscillator();
		const env = ctx.createGain();
		osc.type = 'sine';
		osc.frequency.setValueAtTime(130, at);
		osc.frequency.exponentialRampToValueAtTime(44, at + 0.13);
		env.gain.setValueAtTime(level, at);
		env.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
		osc.connect(env).connect(bus);
		osc.start(at);
		track(osc, at + 0.55);
	};

	const hat = (at: number, level: number): void => {
		const src = ctx.createBufferSource();
		src.buffer = noise;
		const filter = ctx.createBiquadFilter();
		filter.type = 'highpass';
		filter.frequency.value = 7200;
		const env = ctx.createGain();
		env.gain.setValueAtTime(level, at);
		env.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
		src.connect(filter).connect(env).connect(dry);
		src.start(at);
		track(src, at + 0.1);
	};

	const pluck = (note: number, at: number, level: number): void => {
		const osc = ctx.createOscillator();
		const env = ctx.createGain();
		osc.type = 'triangle';
		osc.frequency.value = midiToHz(note);
		env.gain.setValueAtTime(0, at);
		env.gain.linearRampToValueAtTime(level, at + 0.008);
		env.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
		osc.connect(env).connect(dry);
		osc.start(at);
		track(osc, at + 1);
	};

	let step = 0;
	let nextTime = ctx.currentTime + 0.08;

	const schedule = (): void => {
		while (nextTime < ctx.currentTime + LOOKAHEAD) {
			const barStep = step % BAR_STEPS;
			const bar = Math.floor(step / BAR_STEPS);
			const chord = CHORDS[Math.floor(bar / CHORD_BARS) % CHORDS.length];

			if (barStep === 0 && bar % CHORD_BARS === 0) {
				pad(chord, nextTime, STEP * BAR_STEPS * CHORD_BARS);
			}
			if (barStep % 4 === 0) kick(nextTime, barStep === 0 ? 0.62 : 0.42);
			if (barStep % 4 === 2) hat(nextTime, 0.1);
			if (barStep % 2 === 1 && random() > 0.45) hat(nextTime, 0.045);
			if (random() > 0.38) {
				const pool = chord.slice(1);
				const octave = random() > 0.7 ? 24 : 12;
				const note = pool[Math.floor(random() * pool.length)] + octave;
				pluck(note, nextTime, 0.05 + random() * 0.05);
			}

			nextTime += STEP;
			step += 1;
		}
	};

	schedule();
	const timer = setInterval(schedule, TICK_MS);

	return () => {
		clearInterval(timer);
		for (const node of live) {
			try {
				node.stop();
			} catch {
				/* already stopped */
			}
		}
		live.clear();
		bus.disconnect();
		reverb.disconnect();
		wet.disconnect();
		dry.disconnect();
	};
}
