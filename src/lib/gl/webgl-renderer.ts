import { clamp } from '#lib/util/math';
import { BAND_COUNT, SPECTRUM_BINS } from '#lib/audio/spectrum';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders';
import type { FrameData, ViewState, VisualRenderer } from './types';

const MAX_DPR = 2;
const MIN_SCALE = 0.5;
const TARGET_FRAME_MS = 1000 / 55;

export class WebGLUnsupportedError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'WebGLUnsupportedError';
	}
}

type UniformName =
	| 'u_res'
	| 'u_time'
	| 'u_view'
	| 'u_offset'
	| 'u_bands'
	| 'u_energy'
	| 'u_deep'
	| 'u_mid'
	| 'u_hot'
	| 'u_spec'
	| 'u_scene';

const UNIFORMS: readonly UniformName[] = [
	'u_res',
	'u_time',
	'u_view',
	'u_offset',
	'u_bands',
	'u_energy',
	'u_deep',
	'u_mid',
	'u_hot',
	'u_spec',
	'u_scene'
];

export interface WebGLRendererEvents {
	onContextLost(): void;
	onContextRestored(): void;
}

export class WebGLRenderer implements VisualRenderer {
	readonly kind = 'webgl2' as const;

	readonly #canvas: HTMLCanvasElement;
	readonly #events: WebGLRendererEvents;
	readonly #gl: WebGL2RenderingContext;
	readonly #bands = new Float32Array(BAND_COUNT);

	#program: WebGLProgram | null = null;
	#vao: WebGLVertexArrayObject | null = null;
	#texture: WebGLTexture | null = null;
	#uniforms = new Map<UniformName, WebGLUniformLocation>();

	#cssWidth = 1;
	#cssHeight = 1;
	#dpr = 1;
	#quality = 1;
	#frameMsAverage = 16;
	#slowFrames = 0;
	#fastFrames = 0;
	#lost = false;

	constructor(canvas: HTMLCanvasElement, events: WebGLRendererEvents) {
		const gl = canvas.getContext('webgl2', {
			antialias: false,
			alpha: false,
			depth: false,
			stencil: false,
			powerPreference: 'high-performance',
			preserveDrawingBuffer: false
		});
		if (!gl) throw new WebGLUnsupportedError('WebGL2 is not available on this device.');
		this.#canvas = canvas;
		this.#events = events;
		this.#gl = gl;

		canvas.addEventListener('webglcontextlost', this.#handleLost);
		canvas.addEventListener('webglcontextrestored', this.#handleRestored);
		this.#build();
	}

	#handleLost = (event: Event): void => {
		event.preventDefault();
		this.#lost = true;
		this.#events.onContextLost();
	};

	#handleRestored = (): void => {
		this.#build();
		this.#lost = false;
		this.#applySize();
		this.#events.onContextRestored();
	};

	#compile(type: number, source: string): WebGLShader {
		const gl = this.#gl;
		const shader = gl.createShader(type);
		if (!shader) throw new WebGLUnsupportedError('Could not allocate a shader.');
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			const log = gl.getShaderInfoLog(shader) ?? 'unknown error';
			gl.deleteShader(shader);
			throw new WebGLUnsupportedError(`Shader failed to compile: ${log}`);
		}
		return shader;
	}

	#build(): void {
		const gl = this.#gl;
		const vs = this.#compile(gl.VERTEX_SHADER, VERTEX_SHADER);
		const fs = this.#compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
		const program = gl.createProgram();
		if (!program) throw new WebGLUnsupportedError('Could not allocate a program.');
		gl.attachShader(program, vs);
		gl.attachShader(program, fs);
		gl.linkProgram(program);
		gl.deleteShader(vs);
		gl.deleteShader(fs);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			const log = gl.getProgramInfoLog(program) ?? 'unknown error';
			gl.deleteProgram(program);
			throw new WebGLUnsupportedError(`Program failed to link: ${log}`);
		}
		this.#program = program;

		this.#uniforms.clear();
		for (const name of UNIFORMS) {
			const location = gl.getUniformLocation(program, name);
			if (location) this.#uniforms.set(name, location);
		}

		this.#vao = gl.createVertexArray();

		this.#texture = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.#texture);
		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.R8,
			SPECTRUM_BINS,
			1,
			0,
			gl.RED,
			gl.UNSIGNED_BYTE,
			new Uint8Array(SPECTRUM_BINS)
		);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	}

	resize(cssWidth: number, cssHeight: number, dpr: number): void {
		this.#cssWidth = Math.max(1, cssWidth);
		this.#cssHeight = Math.max(1, cssHeight);
		this.#dpr = Math.min(dpr, MAX_DPR);
		this.#applySize();
	}

	#applySize(): void {
		const scale = this.#dpr * this.#quality;
		const width = Math.max(1, Math.round(this.#cssWidth * scale));
		const height = Math.max(1, Math.round(this.#cssHeight * scale));
		if (this.#canvas.width !== width || this.#canvas.height !== height) {
			this.#canvas.width = width;
			this.#canvas.height = height;
		}
	}

	/** Frame-time governor: trades resolution for a steady frame rate. */
	#adapt(dt: number): void {
		const ms = dt * 1000;
		this.#frameMsAverage += (ms - this.#frameMsAverage) * 0.1;
		if (this.#frameMsAverage > TARGET_FRAME_MS * 1.25) {
			this.#slowFrames++;
			this.#fastFrames = 0;
		} else if (this.#frameMsAverage < TARGET_FRAME_MS * 0.75) {
			this.#fastFrames++;
			this.#slowFrames = 0;
		} else {
			this.#slowFrames = this.#fastFrames = 0;
		}
		if (this.#slowFrames > 30 && this.#quality > MIN_SCALE) {
			this.#quality = clamp(this.#quality - 0.125, MIN_SCALE, 1);
			this.#slowFrames = 0;
			this.#applySize();
		} else if (this.#fastFrames > 240 && this.#quality < 1) {
			this.#quality = clamp(this.#quality + 0.125, MIN_SCALE, 1);
			this.#fastFrames = 0;
			this.#applySize();
		}
	}

	render(frame: FrameData, view: ViewState): void {
		if (this.#lost || !this.#program) return;
		const gl = this.#gl;
		this.#adapt(frame.dt);

		gl.viewport(0, 0, this.#canvas.width, this.#canvas.height);
		gl.useProgram(this.#program);
		gl.bindVertexArray(this.#vao);

		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.#texture);
		gl.texSubImage2D(
			gl.TEXTURE_2D,
			0,
			0,
			0,
			SPECTRUM_BINS,
			1,
			gl.RED,
			gl.UNSIGNED_BYTE,
			frame.spectrum
		);

		for (let i = 0; i < BAND_COUNT; i++) this.#bands[i] = frame.bands[i] ?? 0;

		const u = this.#uniforms;
		const { palette } = frame;
		gl.uniform2f(u.get('u_res') ?? null, this.#canvas.width, this.#canvas.height);
		gl.uniform1f(u.get('u_time') ?? null, frame.time);
		gl.uniform3f(u.get('u_view') ?? null, view.yaw, view.pitch, view.distance);
		gl.uniform2f(u.get('u_offset') ?? null, view.shift, view.lift);
		gl.uniform1fv(u.get('u_bands') ?? null, this.#bands);
		gl.uniform1f(u.get('u_energy') ?? null, frame.energy);
		gl.uniform3fv(u.get('u_deep') ?? null, palette.deep);
		gl.uniform3fv(u.get('u_mid') ?? null, palette.mid);
		gl.uniform3fv(u.get('u_hot') ?? null, palette.hot);
		gl.uniform1i(u.get('u_spec') ?? null, 0);
		gl.uniform1f(u.get('u_scene') ?? null, view.scene === 'dome' ? 1 : 0);

		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	dispose(): void {
		this.#canvas.removeEventListener('webglcontextlost', this.#handleLost);
		this.#canvas.removeEventListener('webglcontextrestored', this.#handleRestored);
		const gl = this.#gl;
		if (!this.#lost) {
			if (this.#program) gl.deleteProgram(this.#program);
			if (this.#texture) gl.deleteTexture(this.#texture);
			if (this.#vao) gl.deleteVertexArray(this.#vao);
		}
		this.#program = null;
		this.#texture = null;
		this.#vao = null;
		gl.getExtension('WEBGL_lose_context')?.loseContext();
	}
}
