shader_type sky;
render_mode use_half_res_pass;
uniform float dawn : hint_range(0.0, 1.0) = 0.0;    // the Heart is awake
uniform float gold : hint_range(0.0, 1.0) = 0.0;    // the third source: an amber glow at the horizon
uniform float awake : hint_range(0.0, 1.0) = 0.0;   // share of the sources already lit
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform vec3 planet_dir = vec3(-0.10, 0.475, -0.87);

float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
float stars(vec3 d, float n, float thr) {
	vec3 p = d * n, c = floor(p);
	float h = hash(c);
	return h > thr ? smoothstep(0.34, 0.0, length(p - c - 0.5 + (hash(c + 3.0) - 0.5) * 0.3)) * (h - thr) / (1.0 - thr) : 0.0;
}
void sky() {
	vec3 d = EYEDIR;
	float h = clamp(d.y, -0.1, 1.0), u = pow(clamp(1.0 - h, 0.0, 1.0), 3.2);
	vec3 night = mix(vec3(0.20, 0.235, 0.29), vec3(0.47, 0.51, 0.565), u);   // asleep: a pale, still sky
	vec3 lively = mix(vec3(0.022, 0.022, 0.12), vec3(0.13, 0.27, 0.52), u);
	// dawn: a sun rises behind the Heart
	float away = distance(normalize(d), normalize(vec3(0.05, mix(-0.10, 0.115, dawn), -1.0)));
	vec3 warm = mix(vec3(0.07, 0.07, 0.34), vec3(0.74, 0.28, 0.40), u) + vec3(0.95, 0.42, 0.10) * pow(clamp(1.0 - h, 0.0, 1.0), 10.0) * (0.25 + 0.75 * clamp(-d.z, 0.0, 1.0))
		+ vec3(1.0, 0.56, 0.18) * (0.42 * exp(-away * 3.2) + 1.5 * exp(-away * 10.0)) + vec3(3.0, 2.3, 1.4) * smoothstep(0.075, 0.066, away);
	lively = mix(lively, mix(vec3(0.05, 0.03, 0.17), vec3(0.34, 0.20, 0.36), u) + vec3(0.80, 0.38, 0.10) * pow(clamp(1.0 - h, 0.0, 1.0), 9.0), gold * 0.85);
	vec3 col = mix(mix(night, lively, awake), warm, dawn);
	if (AT_HALF_RES_PASS) {
		// slow clouds and, once the Heart is awake, an aurora
		vec2 p = d.xz / (d.y + 0.22);
		float c = texture(noise_tex, p * 0.075 + TIME * 0.0006).r * 0.65 + texture(noise_tex, p * 0.21 - TIME * 0.0009).r * 0.35;
		float cloud = smoothstep(0.50, 0.78, c) * smoothstep(0.0, 0.18, d.y) * 0.75;
		float w = texture(noise_tex, vec2(p.x * 0.05, TIME * 0.003)).r;
		float band = abs(p.y * 0.55 + 1.05 + (w - 0.5) * 2.6 + sin(p.x * 1.3 + TIME * 0.10) * 0.28);
		float cur = exp(-band * 3.2) * (0.55 + 0.45 * texture(noise_tex, vec2(p.x * 0.55 + TIME * 0.004, 0.3)).r * 2.0);
		vec3 au = mix(vec3(0.05, 0.95, 0.65), vec3(0.55, 0.25, 1.0), clamp(band * 1.8 + d.y * 0.5, 0.0, 1.0)) * cur * smoothstep(0.05, 0.35, d.y);
		COLOR = au * (0.06 * awake + 0.30 * dawn);
		ALPHA = cloud;
	} else {
		vec3 pd = normalize(planet_dir);
		vec3 px = normalize(cross(pd, vec3(0.35, 1.0, 0.1))), py = cross(px, pd);
		vec2 q = vec2(dot(d, px), dot(d, py)) / 0.150;
		float front_side = step(0.0, dot(d, pd)), r = length(q);
		float s = stars(d, 170.0, 0.985) + 1.6 * stars(d, 80.0, 0.992);
		float disc = smoothstep(1.0, 0.985, r) * front_side;
		vec3 sn = vec3(q, sqrt(max(0.0, 1.0 - r * r)));
		float light = smoothstep(-0.25, 0.9, dot(sn, normalize(vec3(-0.60, 0.40, 0.62))));
		float bands = texture(noise_tex, vec2(q.x * 0.05, q.y * 0.33 + q.x * 0.05)).r;
		vec3 pc = mix(vec3(0.16, 0.26, 0.55), mix(vec3(0.60, 0.72, 0.95), vec3(0.72, 0.50, 0.85), bands), smoothstep(0.35, 0.65, bands));
		pc = mix(vec3(dot(pc, vec3(0.33))) * vec3(0.9, 0.97, 1.05) * 1.5, pc, awake);
		pc = mix(pc, pc * vec3(1.35, 0.85, 0.75) + vec3(0.12, 0.03, 0.0), dawn);
		col += s * (1.0 - disc) * smoothstep(0.02, 0.3, d.y) * vec3(0.8, 0.9, 1.0) * (1.0 - 0.6 * dawn) * awake;
		col = mix(col, col * 0.55 + pc * light * 0.62, disc);
		col += mix(vec3(0.30), vec3(0.20, 0.32, 0.65), awake) * exp(-max(0.0, r - 1.0) * 4.0) * 0.22 * front_side * (1.0 - disc);
		// a thin tilted ring around the planet
		vec2 k = vec2(q.x, q.y * 4.6 + q.x * 0.5);
		float rr = length(k), ringm = smoothstep(1.28, 1.34, rr) * smoothstep(2.05, 1.9, rr) * (0.45 + 0.55 * texture(noise_tex, vec2(rr * 0.9, 0.5)).r) * front_side;
		float behind = disc * step(0.0, k.y);
		col += mix(mix(vec3(0.55, 0.58, 0.62), vec3(0.35, 0.48, 0.80), awake), vec3(1.0, 0.65, 0.45), dawn) * ringm * (1.0 - behind) * 0.28;
		vec4 half_res = HALF_RES_COLOR;
		col = mix(col, mix(mix(vec3(0.42, 0.455, 0.51), vec3(0.09, 0.13, 0.30), awake), vec3(0.85, 0.36, 0.38), dawn), half_res.a * 0.8) + half_res.rgb;
		COLOR = col;
	}
}
