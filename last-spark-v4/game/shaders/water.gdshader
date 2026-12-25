shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
#include "life.gdshaderinc"

uniform sampler2D reflection : source_color, repeat_disable, filter_linear;
uniform sampler2D waves : hint_normal, repeat_enable, filter_linear_mipmap;
uniform sampler2D caustics : repeat_enable, filter_linear_mipmap;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform sampler2D depth_tex : hint_depth_texture, repeat_disable, filter_nearest;
uniform vec3 deep_blue : source_color = vec3(0.010, 0.030, 0.075);
uniform vec3 tide_a : source_color = vec3(0.30, 0.22, 1.0);
uniform vec3 tide_b : source_color = vec3(0.05, 0.65, 1.0);
uniform float still : hint_range(0.0, 1.0) = 0.035;    // height of the waves asleep
uniform float ripple : hint_range(0.0, 1.0) = 0.4375;  // and awake
uniform float glow : hint_range(0.0, 3.0) = 1.0;
uniform float reflect_power : hint_range(0.0, 2.0) = 0.9;
uniform vec4 rings[8];   // footsteps: xz, age, strength

varying vec3 wpos;

void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }

void fragment() {
	vec2 a = texture(waves, wpos.xz * 0.09 + TIME * vec2(0.012, 0.008)).xy * 2.0 - 1.0;
	vec2 b = texture(waves, wpos.xz * 0.23 - TIME * vec2(0.010, 0.017)).xy * 2.0 - 1.0;
	float crust = texture(noise_tex, wpos.xz * 0.05).r * 0.6 + texture(noise_tex, wpos.xz * 0.23).a * 0.4;
	vec3 ash_grey = vec3(0.30, 0.34, 0.40) * (0.65 + 0.6 * crust);

	vec3 color = ash_grey;
	float swell = still;
	float light = 0.0;

	// what the wave wakes up
	float life = waking(wave_tide, wpos);
	color = mix(color, deep_blue, life);
	swell = mix(swell, ripple, life);
	light = glow * life;

	float flash = front(wave_tide, wpos, 3.0);
	// asleep the lagoon is a flat, dull sheet; awake it moves, and the wave lifts it as it passes
	vec2 slope = (a + b * 0.6) * swell * 0.22 / (1.0 + 0.03 * length(VERTEX));
	slope += normalize(wpos.xz - wave_tide.xy + 0.001) * flash * 0.35;
	float ring = 0.0;
	for (int i = 0; i < 8; i++) {
		if (rings[i].w <= 0.0) continue;
		vec2 d = wpos.xz - rings[i].xy;
		float r = length(d), x = r - rings[i].z * 1.7;
		float k = exp(-x * x * 26.0) * rings[i].w * exp(-rings[i].z * 1.5);
		slope += normalize(d + 0.001) * k * 0.7;
		ring += k;
	}
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(slope.x, 1.0, slope.y)), 0.0)).xyz);
	float dz = texture(depth_tex, SCREEN_UV).x;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, dz, 1.0);
	float gap = max(0.0, VERTEX.z - v.z / v.w);
	float shore = exp(-gap * 2.6);
	float dawn = reach(wave_dawn, wpos, 10.0);
	float fres = 0.10 + 0.90 * pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	vec2 uv = vec2(SCREEN_UV.x, 1.0 - SCREEN_UV.y) + slope * vec2(0.10, 0.20);
	vec3 refl = texture(reflection, clamp(uv, 0.002, 0.998)).rgb;
	float net = texture(caustics, wpos.xz * 0.10 + slope * 0.15 + TIME * 0.006).r * texture(noise_tex, wpos.xz * 0.02 + TIME * 0.004).r * 2.0;
	float net2 = texture(caustics, wpos.xz * 0.24 - slope * 0.2 - TIME * 0.009).r;
	float specks = texture(noise_tex, wpos.xz * 0.35 + TIME * 0.006).b;
	vec3 tide = mix(tide_a, tide_b, clamp(net + slope.x * 2.0, 0.0, 1.0));
	float sparkle = net * 0.55 + net2 * net * 0.7 + specks * 0.5 + shore * 0.75 + 0.05;
	ALBEDO = color;
	ROUGHNESS = mix(0.55, 0.18, life);
	SPECULAR = 0.35;
	EMISSION = refl * fres * reflect_power * mix(0.55, 1.0, life)
		+ tide * sparkle * light
		+ tide * ring * (0.10 + 1.6 * life)
		+ (tide + 0.3) * flash * (0.35 + net2 * 2.5)
		+ vec3(1.0, 0.55, 0.2) * dawn * net * 0.12
		+ mix(vec3(0.10, 0.11, 0.13), vec3(0.025, 0.04, 0.07), life) * shore;
	ALPHA = clamp(0.35 + gap * 1.5 + life * 0.2 + (1.0 - life) * 0.35, 0.0, 1.0);
}
