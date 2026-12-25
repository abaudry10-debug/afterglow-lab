shader_type spatial;
render_mode diffuse_burley;
#include "life.gdshaderinc"

uniform sampler2D chisel : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform sampler2D caustics : repeat_enable, filter_linear_mipmap;
uniform vec3 stone_a : source_color = vec3(0.17, 0.21, 0.31);
uniform vec3 stone_b : source_color = vec3(0.30, 0.34, 0.44);
uniform vec3 moss : source_color = vec3(0.05, 0.20, 0.23);
uniform float moss_amount : hint_range(0.0, 1.0) = 0.5;
uniform float scale : hint_range(0.05, 2.0) = 0.42;
uniform float relief : hint_range(0.0, 2.0) = 0.9;
group_uniforms inlay;
uniform int channel : hint_range(0, 3) = 2;
uniform float early : hint_range(0.0, 1.0) = 0.45;   // share of the colour that comes back with the first wave
uniform vec3 inlay_color : source_color = vec3(1.0, 0.55, 0.14);
uniform float inlay_glow : hint_range(0.0, 12.0) = 3.2;
uniform vec3 rim_color : source_color = vec3(0.25, 0.45, 0.85);
uniform float rim_power : hint_range(0.0, 1.0) = 0.16;
instance uniform float charge : hint_range(0.0, 1.0) = 0.0;   // lights one object on its own, before the wave

varying vec3 wpos;
varying vec3 wnorm;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnorm = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}

void fragment() {
	vec3 n = normalize(wnorm);
	vec3 b = pow(abs(n), vec3(5.0));
	b /= b.x + b.y + b.z;
	vec3 q = wpos * scale;
	vec3 tx = texture(chisel, q.zy).xyz * 2.0 - 1.0, ty = texture(chisel, q.xz).xyz * 2.0 - 1.0, tz = texture(chisel, q.xy).xyz * 2.0 - 1.0;
	vec3 bumped = normalize(n + (vec3(0.0, tx.yx) * b.x + vec3(ty.x, 0.0, ty.y) * b.y + vec3(tz.xy, 0.0) * b.z) * relief);
	vec4 big = texture(noise_tex, (b.y > 0.5 ? wpos.xz : vec2(wpos.x + wpos.z, wpos.y)) * 0.055);
	vec4 small = texture(noise_tex, (b.y > 0.5 ? wpos.xz : vec2(wpos.x + wpos.z, wpos.y)) * 0.31);
	float bloom = max(max(reach(wave_bloom, wpos, 6.0), reach(wave_dawn, wpos, 6.0)), near_spark(wpos));
	float life = max(reach(wave_of(channel), wpos, 5.0), charge);
	vec3 col = mix(stone_a, stone_b, clamp(big.r * 1.3 - 0.25 + (COLOR.a - 0.5) * 0.35, 0.0, 1.0)) * (0.72 + 0.56 * small.a);
	float edge = clamp(dot(bumped, n) * -4.0 + 4.0, 0.0, 1.0);
	col += edge * 0.05;
	float m = smoothstep(0.35, 0.8, bumped.y + (big.r - 0.5) * 1.4 + (small.r - 0.5) * 0.6) * moss_amount;
	col = mix(col, mix(vec3(0.07, 0.11, 0.17), moss, bloom) * (0.6 + 0.8 * small.r), m);
	float tone = clamp(max(life, max(bloom * early, reach(wave_dawn, wpos, 6.0))), 0.0, 1.0);
	col = mix(ash(col, 1.15) * mix(0.80, 1.12, small.r * big.r * 2.0), col, tone);
	ALBEDO = col * mix(vec3(0.50, 0.58, 0.72), vec3(1.0), COLOR.r);
	NORMAL = normalize((VIEW_MATRIX * vec4(bumped, 0.0)).xyz);
	ROUGHNESS = mix(0.78, 0.95, m);
	SPECULAR = 0.4;
	float groove = smoothstep(0.45, 0.95, COLOR.g);
	float flow = 0.72 + 0.28 * sin((wpos.x + wpos.y * 1.7 + wpos.z) * 2.2 - TIME * 2.4);
	float flash = front(wave_of(channel), wpos, 3.0);
	ALBEDO *= 1.0 - mix(0.55, 0.8, tone) * groove;
	// the moving light of the water on everything that stands close to it
	float shimmer = texture(caustics, vec2(wpos.x + wpos.y * 0.6, wpos.z - wpos.y * 0.5) * 0.16 + TIME * vec2(0.010, -0.007)).r;
	float wet = reach(wave_tide, wpos, 6.0) * exp(-max(0.0, wpos.y) * 0.55) * (1.0 - smoothstep(24.0, 34.0, length(wpos.xz - vec2(2.0, -12.0))));
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.5);
	EMISSION = inlay_color * groove * (life * inlay_glow * flow + flash * 5.0)
		+ inlay_color * COLOR.g * (1.0 - groove) * life * 0.5
		+ mix(vec3(0.5, 0.55, 0.62), rim_color, tone) * rim * rim_power * COLOR.r
		+ vec3(0.42, 0.22, 1.0) * shimmer * shimmer * wet * 0.55
		+ vec3(0.1, 0.9, 0.85) * m * front(wave_bloom, wpos, 2.5) * 0.7
		+ inlay_color * flash * 0.30;
	AO = COLOR.r;
	AO_LIGHT_AFFECT = 0.35;
}
