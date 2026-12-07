export type RGB = readonly [number, number, number];

export interface Palette {
	readonly deep: RGB;
	readonly mid: RGB;
	readonly hot: RGB;
}

/** Audio-derived data shared by every renderer, produced once per frame. */
export interface FrameData {
	/** Seconds of scene time (advances with real time). */
	readonly time: number;
	readonly dt: number;
	/** 256 log-spaced, temporally smoothed magnitudes. */
	readonly spectrum: Uint8Array;
	/** 1024 time-domain samples centred on 128. */
	readonly waveform: Uint8Array;
	/** Smoothed band energies, 0..1 (see BANDS). */
	readonly bands: ArrayLike<number>;
	readonly energy: number;
	readonly palette: Palette;
}

export type SceneId = 'planet' | 'dome';

export interface ViewState {
	readonly scene: SceneId;
	readonly yaw: number;
	readonly pitch: number;
	readonly distance: number;
	/** Horizontal offset of the subject in viewport-height units. */
	readonly shift: number;
	/** Vertical offset of the subject in viewport-height units (up is positive). */
	readonly lift: number;
}

export interface VisualRenderer {
	readonly kind: 'webgl2' | 'canvas2d';
	resize(cssWidth: number, cssHeight: number, dpr: number): void;
	render(frame: FrameData, view: ViewState): void;
	dispose(): void;
}
