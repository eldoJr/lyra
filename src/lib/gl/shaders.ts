export const VERTEX_SHADER = /* glsl */ `#version 300 es
// Full-screen triangle, no vertex buffer needed.
void main() {
	vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * A spectral planet: the FFT is wrapped around the equator (bass on +X,
 * air on -X), displacing a raymarched sphere. Height is read back as
 * topographic contour lines. An orbital ring carries the same spectrum
 * as radial hairlines.
 */
export const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;

uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_view;      // yaw, pitch, distance
uniform vec2 u_offset;    // subject offset in viewport-height units
uniform float u_bands[6];
uniform float u_energy;
uniform vec3 u_deep;
uniform vec3 u_mid;
uniform vec3 u_hot;
uniform sampler2D u_spec;
uniform float u_scene;    // 0 = planet, 1 = dome

out vec4 outColor;

const float RADIUS = 1.0;
const float BOUND = 1.8;
const int STEPS = 64;
const vec3 BONE = vec3(0.949, 0.937, 0.910);

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float hash31(vec3 p) {
	p = fract(p * vec3(443.897, 441.423, 437.195));
	p += dot(p, p.yzx + 19.19);
	return fract((p.x + p.y) * p.z);
}

float spectrumAt(float x) {
	return texture(u_spec, vec2(clamp(x, 0.0, 1.0), 0.5)).r;
}

float terrain(vec3 n) {
	float around = atan(n.z, n.x) * 0.15915494 + 0.5;
	float mirrored = abs(around * 2.0 - 1.0);
	float belt = smoothstep(1.0, 0.12, abs(n.y));
	float s = spectrumAt(mirrored);
	float swell = sin(n.y * 14.0 - u_time * 0.5) * 0.5 + 0.5;
	float drift = sin(n.x * 4.0 + u_time * 0.17)
		* sin(n.y * 3.0 - u_time * 0.11)
		* sin(n.z * 4.0 + u_time * 0.13);
	return s * belt * 0.62
		+ swell * 0.03 * (0.25 + u_bands[1])
		+ drift * 0.035 * (0.35 + u_bands[3]);
}

float map(vec3 p) {
	float r = length(p);
	float h = terrain(p / r);
	return (r - (RADIUS + 0.04 * u_bands[0] + h)) * 0.55;
}

vec3 calcNormal(vec3 p) {
	const vec2 k = vec2(1.0, -1.0);
	const float e = 0.0012;
	return normalize(
		k.xyy * map(p + k.xyy * e) +
		k.yyx * map(p + k.yyx * e) +
		k.yxy * map(p + k.yxy * e) +
		k.xxx * map(p + k.xxx * e)
	);
}

float stars(vec3 d) {
	vec3 p = d * 72.0;
	vec3 id = floor(p);
	vec3 f = fract(p) - 0.5;
	float h = hash31(id);
	float twinkle = 0.6 + 0.4 * sin(u_time * 2.0 + h * 40.0);
	return step(0.993, h) * smoothstep(0.24, 0.0, length(f)) * twinkle * (0.35 + u_bands[5] * 1.4);
}

mat3 rotZ(float a) {
	float c = cos(a), s = sin(a);
	return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
}

// Inside-out view: the spectrum as luminous pillars on a LED dome.
vec3 dome(vec3 rd, vec2 uv) {
	const float PI = 3.14159265;
	float lon = atan(rd.z, rd.x);
	float lat = asin(clamp(rd.y, -1.0, 1.0));
	float a = abs(lat);

	vec3 col = u_deep * (0.22 + 0.8 * smoothstep(-0.35, 1.3, lat));

	float mv = lon * (18.0 / PI);
	float lv = lat * (24.0 / PI);
	float mw = min(fwidth(mv), 0.15);
	float lw = min(fwidth(lv), 0.5);
	float meridian = 1.0 - smoothstep(mw * 0.5, mw * 1.5 + 1e-4, abs(fract(mv + 0.5) - 0.5));
	float parallel = 1.0 - smoothstep(lw * 0.5, lw * 1.5 + 1e-4, abs(fract(lv + 0.5) - 0.5));
	float poleFade = smoothstep(1.4, 0.95, a);
	col += BONE * (meridian * poleFade + parallel) * 0.055;

	float cols = 72.0;
	float cx = abs(lon) / PI * cols;
	float ci = floor(cx);
	float cf = fract(cx);
	float s = spectrumAt((ci + 0.5) / cols);
	float top = 0.05 + s * 1.15;
	float gap = smoothstep(0.06, 0.14, cf) * smoothstep(0.94, 0.86, cf);
	float floorDim = lat < 0.0 ? 0.26 : 1.0;
	float lit = step(a, top) * gap * floorDim;
	float rowPhase = fract(a * 34.0);
	float seg = 0.5 + 0.5 * smoothstep(0.06, 0.2, rowPhase) * smoothstep(0.96, 0.84, rowPhase);
	float k = clamp(a / max(top, 0.01), 0.0, 1.0);
	vec3 pillar = mix(u_mid, u_hot, pow(k, 2.0) * (0.35 + 0.65 * s));
	col = mix(col, pillar, lit * seg * 0.92 * (1.0 - 0.55 * smoothstep(0.0, 1.3, a)));

	col += u_mid * exp(-a * 16.0) * (0.22 + 0.55 * u_energy);
	col += BONE * stars(rd) * 0.6 * step(0.0, lat);

	col = col / (1.0 + col * 0.3);
	col *= 0.7 + 0.3 * exp(-dot(uv, uv) * 0.25);
	col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) / 255.0;
	return col;
}

void main() {
	vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
	if (u_scene > 0.5) {
		float y = -u_view.x, p = u_view.y;
		vec3 fwd = vec3(cos(p) * sin(y), sin(p), cos(p) * cos(y));
		vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
		vec3 upv = cross(right, fwd);
		float focal = 1.15 * 4.9 / u_view.z;
		outColor = vec4(dome(normalize(uv.x * right + uv.y * upv + focal * fwd), uv), 1.0);
		return;
	}
	uv -= u_offset * 2.0;

	float yaw = u_view.x, pitch = u_view.y, dist = u_view.z;
	vec3 ro = dist * vec3(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw));
	vec3 fw = normalize(-ro);
	vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
	vec3 up = cross(rt, fw);
	vec3 rd = normalize(uv.x * rt + uv.y * up + 1.7 * fw);

	// Backdrop
	float vignette = exp(-dot(uv, uv) * 0.32);
	vec3 col = u_deep * (0.16 + 0.55 * vignette);
	col += BONE * stars(rd) * 0.55;

	// Raymarch the displaced sphere inside a bounding sphere
	float b = dot(ro, rd);
	float disc = b * b - (dot(ro, ro) - BOUND * BOUND);
	float t = 1e3;
	float minD = 1e3;
	bool hit = false;
	if (disc > 0.0) {
		float s = sqrt(disc);
		t = max(-b - s, 0.0);
		float tFar = -b + s;
		for (int i = 0; i < STEPS; i++) {
			float d = map(ro + rd * t);
			minD = min(minD, d);
			if (d < 0.0008) { hit = true; break; }
			t += d;
			if (t > tFar) break;
		}
	}

	// Derivative-bearing values are computed outside of branches.
	vec3 hp = ro + rd * t;
	vec3 hn = normalize(hp);
	float height = terrain(hn);
	float contour = height * 18.0;
	float cw = min(fwidth(contour), 0.5);
	float cd = abs(fract(contour + 0.5) - 0.5);
	float line = 1.0 - smoothstep(cw * 0.5, cw * 1.5 + 1e-4, cd);

	mat3 ringM = rotZ(0.5);
	vec3 ro2 = ringM * ro;
	vec3 rd2 = ringM * rd;
	float tr = -ro2.y / rd2.y;
	vec3 q = ro2 + rd2 * tr;
	float rr = length(q.xz);
	float rv = rr * 36.0;
	float rw = min(fwidth(rv), 0.5);
	float ringLine = 1.0 - smoothstep(rw * 0.5, rw * 1.5 + 1e-4, abs(fract(rv + 0.5) - 0.5));

	if (hit) {
		vec3 n = calcNormal(hp);
		vec3 L = normalize(vec3(-0.5, 0.6, 0.7));
		float dif = clamp(dot(n, L), 0.0, 1.0);
		float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
		float hf = clamp(height / 0.7, 0.0, 1.0);
		vec3 base = mix(u_deep * 1.8, u_mid, smoothstep(0.0, 0.85, hf));
		base = mix(base, u_hot, smoothstep(0.55, 1.0, hf) * (0.35 + u_energy));
		col = base * (0.2 + 0.95 * dif)
			+ u_mid * fres * 0.55
			+ BONE * line * (0.07 + 0.42 * hf) * (0.35 + 0.65 * dif);
	} else {
		col += u_mid * exp(-minD * 7.0) * (0.14 + 0.5 * u_energy);
	}

	// Orbital ring, hidden by the planet when behind it
	bool ringVisible = tr > 0.0 && (!hit || tr < t);
	if (ringVisible && rr > 1.4 && rr < 2.15) {
		float span = (rr - 1.4) / 0.75;
		float mag = spectrumAt(span);
		float fade = smoothstep(0.0, 0.06, span) * smoothstep(1.0, 0.86, span);
		float edge = 1.0 - smoothstep(0.0, rw * 1.5 + 1e-4, min(rr - 1.4, 2.15 - rr));
		float a = (ringLine * (0.1 + 0.9 * mag) * fade + edge * 0.4) * 0.5;
		col = mix(col, mix(u_mid, BONE, 0.2 + 0.4 * mag), clamp(a, 0.0, 1.0));
	}

	// Soft shoulder, edge falloff, dither
	col = col / (1.0 + col * 0.3);
	col *= 0.78 + 0.22 * vignette;
	col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) / 255.0;
	outColor = vec4(col, 1.0);
}`;
