shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
#include "life.gdshaderinc"
// Soft sheets of mist: they separate the planes of the landscape.
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform sampler2D depth_tex : hint_depth_texture, repeat_disable, filter_nearest;
uniform vec3 asleep : source_color = vec3(0.12, 0.21, 0.36);
uniform vec3 lively : source_color = vec3(0.14, 0.42, 0.60);
uniform vec3 warm : source_color = vec3(0.42, 0.20, 0.36);
uniform float density : hint_range(0.0, 1.0) = 0.35;
varying vec3 wpos;
void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(vec4(normalize(cross(vec3(0.0, 1.0, 0.0), INV_VIEW_MATRIX[2].xyz)) * length(MODEL_MATRIX[0].xyz), 0.0), vec4(0.0, length(MODEL_MATRIX[1].xyz), 0.0, 0.0), vec4(INV_VIEW_MATRIX[2].xyz, 0.0), MODEL_MATRIX[3]);
	wpos = MODEL_MATRIX[3].xyz;
}
void fragment() {
	vec2 c = UV * 2.0 - 1.0;
	float n = texture(noise_tex, UV * vec2(0.45, 0.16) + wpos.xz * 0.013 + vec2(TIME * 0.0035, 0.0)).r;
	float shape = smoothstep(1.0, 0.1, abs(c.x)) * smoothstep(1.0, 0.0, c.y) * smoothstep(-1.0, -0.2, c.y);
	float dz = texture(depth_tex, SCREEN_UV).x;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, dz, 1.0);
	float soft = clamp((VERTEX.z - v.z / v.w) * 0.35, 0.0, 1.0) * smoothstep(3.0, 11.0, -VERTEX.z);
	float a = reach(wave_bloom, wpos, 12.0), w = reach(wave_dawn, wpos, 20.0);
	ALBEDO = mix(mix(asleep, lively, a), warm, w * 0.8);
	ALPHA = shape * smoothstep(0.30, 0.75, n) * soft * density;
}
