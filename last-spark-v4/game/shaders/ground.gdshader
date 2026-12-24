shader_type spatial;
render_mode diffuse_burley;
#include "life.gdshaderinc"

uniform sampler2D chisel : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap_anisotropic;
uniform vec3 soil : source_color = vec3(0.075, 0.09, 0.15);
uniform vec3 moss_asleep : source_color = vec3(0.09, 0.14, 0.21);
uniform vec3 moss_awake : source_color = vec3(0.03, 0.22, 0.25);
uniform vec3 path_color : source_color = vec3(0.24, 0.26, 0.34);
uniform vec3 rock_color : source_color = vec3(0.18, 0.22, 0.32);
uniform vec3 vein_color : source_color = vec3(0.08, 0.95, 0.85);
uniform float vein_glow : hint_range(0.0, 8.0) = 1.1;

varying vec3 wpos;
varying vec3 wnorm;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnorm = NORMAL;
}

void fragment() {
	vec3 n = normalize(wnorm);
	vec4 big = texture(noise_tex, wpos.xz * 0.033);
	vec4 mid = texture(noise_tex, wpos.xz * 0.115 + 0.3);
	vec4 fine = texture(noise_tex, wpos.xz * 0.47);
	float life = max(max(reach(wave_bloom, wpos, 5.0), reach(wave_dawn, wpos, 5.0)), near_spark(wpos));
	float tide = reach(wave_tide, wpos, 5.0);
	float path = smoothstep(0.35, 0.65, COLOR.r + (mid.r - 0.5) * 0.7);
	float rock = smoothstep(0.80, 0.62, n.y + (mid.r - 0.5) * 0.2);
	float wet = 1.0 - smoothstep(0.02, 0.45, wpos.y + (mid.r - 0.5) * 0.3);
	vec3 t = texture(chisel, wpos.xz * mix(0.35, 0.8, path)).xyz * 2.0 - 1.0;
	vec3 bumped = normalize(n + vec3(t.x, 0.0, t.y) * mix(0.45, 1.0, max(path, rock)));
	vec3 mossy = mix(moss_asleep, moss_awake, life) * (0.45 + 1.1 * fine.r * mid.r * 2.0);
	vec3 col = mix(soil, mossy, smoothstep(0.25, 0.55, mid.r + big.r * 0.4));
	col = mix(col, path_color * (0.55 + 0.6 * fine.a), path);
	col = mix(col, rock_color * (0.5 + 0.8 * fine.a), rock);
	col *= mix(1.0, 0.45, wet);
	float near = near_spark(wpos) * (1.0 - reach(wave_bloom, wpos, 5.0));
	ALBEDO = mix(ash(col, 1.25), col, life * (1.0 - 0.55 * near));
	NORMAL = normalize((VIEW_MATRIX * vec4(bumped, 0.0)).xyz);
	ROUGHNESS = mix(0.92, 0.35, wet * 0.8);
	SPECULAR = mix(0.3, 0.6, wet);
	float flash = front(wave_bloom, wpos, 3.5);
	float veins = mid.g * mid.g * (1.0 - 0.75 * path) * (1.0 - rock);
	float pulse = 0.55 + 0.45 * sin(distance(wpos.xz, wave_bloom.xy) * 0.7 - TIME * 1.6);
	float dots = fine.b * smoothstep(0.45, 0.7, big.r) * (1.0 - path);
	EMISSION = vein_color * veins * (life * vein_glow * (0.25 + 0.75 * pulse) * smoothstep(0.25, 0.75, big.r) + flash * 5.0)
		+ vein_color * near * (veins * 2.6 + mid.g * 0.12)
		+ mix(vein_color, vec3(0.45, 0.4, 1.0), big.r) * dots * life * 0.9
		+ vein_color * flash * 0.22
		+ vec3(0.45, 0.25, 1.0) * front(wave_tide, wpos, 3.0) * (0.12 + veins * 3.0)
		+ vec3(1.0, 0.55, 0.15) * (front(wave_ember, wpos, 3.0) + front(wave_dawn, wpos, 6.0) * 1.6) * (0.12 + veins * 3.0)
		+ vec3(0.35, 0.3, 1.0) * wet * tide * mid.g * 0.5;
	AO = COLOR.g;
}
