shader_type spatial;
render_mode diffuse_burley;
#include "life.gdshaderinc"

uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform int channel : hint_range(0, 3) = 0;
uniform vec3 deep : source_color = vec3(0.02, 0.10, 0.22);
uniform vec3 core : source_color = vec3(0.02, 0.72, 0.90);
uniform vec3 edge : source_color = vec3(0.45, 0.35, 1.0);
uniform float glow : hint_range(0.0, 12.0) = 2.0;
instance uniform float charge : hint_range(0.0, 1.5) = 0.0;

varying vec3 local;
varying vec3 wpos;
varying vec3 lview;
varying vec3 lnorm;

void vertex() {
	local = VERTEX;
	lnorm = NORMAL;
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	lview = (inverse(MODEL_MATRIX) * vec4(CAMERA_POSITION_WORLD, 1.0)).xyz - VERTEX;
}

void fragment() {
	float life = max(max(reach(wave_of(channel), wpos, 5.0), charge), near_spark(wpos));
	float flash = front(wave_of(channel), wpos, 2.5);
	// look into the crystal: march a few steps along the refracted ray through a noise volume
	vec3 dir = refract(-normalize(lview), normalize(lnorm), 0.7);
	float inside = 0.0;
	vec3 p = local;
	for (int i = 1; i <= 4; i++) {
		p += dir * 0.11;
		float cloud = texture(noise_tex, p.xy * 0.16 + p.z * 0.11).r * texture(noise_tex, p.zy * 0.27 + p.x * 0.13).r * 2.6;
		float v = cloud * cloud + 0.35 * texture(noise_tex, p.xy * 0.4 + p.z * 0.3).g * cloud;
		inside += v * exp(-float(i) * 0.35);
	}
	float f = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.2);
	ALBEDO = mix(vec3(0.42, 0.46, 0.53) * (0.7 + 0.6 * COLOR.g), core * 0.15, min(1.0, life * 1.2));
	ROUGHNESS = mix(0.42, 0.14, life);
	SPECULAR = 0.6;
	METALLIC = 0.0;
	vec3 inner = mix(core, edge, clamp(f * 0.7 + COLOR.a * 0.45 + COLOR.g * 0.35 - 0.30, 0.0, 1.0));
	float breathe = 0.88 + 0.12 * sin(TIME * 1.7 + wpos.x + wpos.z);
	EMISSION = inner * (inside * inside * 0.34 + COLOR.g * 0.09 + 0.02) * life * glow * breathe
		+ mix(vec3(0.16, 0.18, 0.21), edge * 0.67, life) * f + vec3(0.10) * inside * (1.0 - life)
		+ (core + 0.15) * flash * 0.55;
}
