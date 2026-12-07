import { readPalette } from '#lib/gl/palette';
import { DEFAULT_PALETTE } from '#lib/gl/palette';
import type { Palette, SceneId } from '#lib/gl/types';

export type ThemeId = 'ember' | 'glacier' | 'orchid';
export type MotionMode = 'high' | 'low';

export const THEMES: readonly { id: ThemeId; label: string }[] = [
	{ id: 'ember', label: 'Ember' },
	{ id: 'glacier', label: 'Glacier' },
	{ id: 'orchid', label: 'Orchid' }
];

const STORAGE_KEY = 'lyra:settings:v1';

interface Persisted {
	theme?: ThemeId;
	motion?: MotionMode;
	sensitivity?: number;
	volume?: number;
	scene?: SceneId;
}

const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);
const isMotion = (v: unknown): v is MotionMode => v === 'high' || v === 'low';

function load(): Persisted {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		return raw ? (JSON.parse(raw) as Persisted) : {};
	} catch {
		return {};
	}
}

/**
 * User-facing preferences. Motion defaults to Low when the OS asks for
 * reduced motion, follows later OS changes until the user chooses
 * explicitly, and is then persisted.
 */
class Settings {
	theme = $state<ThemeId>('ember');
	motion = $state<MotionMode>('high');
	scene = $state<SceneId>('planet');
	sensitivity = $state(1);
	volume = $state(0.8);
	systemReducedMotion = $state(false);
	palette = $state.raw<Palette>(DEFAULT_PALETTE);

	#motionChosen = false;
	#ready = false;

	/** Call once from the browser. Returns a teardown function. */
	init(): () => void {
		const saved = load();
		if (isTheme(saved.theme)) this.theme = saved.theme;
		if (saved.scene === 'planet' || saved.scene === 'dome') this.scene = saved.scene;
		if (typeof saved.sensitivity === 'number') this.sensitivity = saved.sensitivity;
		if (typeof saved.volume === 'number') this.volume = saved.volume;

		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		this.systemReducedMotion = query.matches;
		if (isMotion(saved.motion)) {
			this.motion = saved.motion;
			this.#motionChosen = true;
		} else {
			this.motion = query.matches ? 'low' : 'high';
		}
		const onChange = (event: MediaQueryListEvent): void => {
			this.systemReducedMotion = event.matches;
			if (!this.#motionChosen) this.motion = event.matches ? 'low' : 'high';
		};
		query.addEventListener('change', onChange);

		this.#ready = true;
		const stop = $effect.root(() => {
			$effect(() => {
				const root = document.documentElement;
				root.dataset.theme = this.theme;
				root.dataset.motion = this.motion;
				this.palette = readPalette(root);
			});
			$effect(() => {
				const snapshot: Persisted = {
					theme: this.theme,
					scene: this.scene,
					sensitivity: this.sensitivity,
					volume: this.volume,
					...(this.#motionChosen ? { motion: this.motion } : {})
				};
				try {
					localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
				} catch {
					/* storage unavailable: preferences simply won't persist */
				}
			});
		});

		return () => {
			stop();
			query.removeEventListener('change', onChange);
			this.#ready = false;
		};
	}

	setMotion(mode: MotionMode): void {
		this.#motionChosen = true;
		this.motion = mode;
	}

	toggleMotion(): void {
		this.setMotion(this.motion === 'high' ? 'low' : 'high');
	}

	get ready(): boolean {
		return this.#ready;
	}
}

export const settings = new Settings();
