shader_type spatial;
render_mode unshaded, depth_test_disabled, depth_draw_never, fog_disabled, shadows_disabled, cull_disabled;
#include "life.gdshaderinc"
// Filming only: writes where the edge of each wave is on screen (R = first, G = second, B = third and Heart), read back by the edit.
uniform sampler2D depth_tex : hint_depth_texture, repeat_disable, filter_nearest;
uniform float width = 6.0;
void vertex() { POSITION = vec4(VERTEX.xy * 2.0, 1.0, 1.0); }
float ring(vec4 w, vec3 p) {
	float d = distance(p.xz, w.xy) - w.z;   // the band that runs just ahead of the change
	return w.z <= 0.01 ? 0.0 : smoothstep(-0.5, 0.15, d) * (1.0 - smoothstep(width * 0.55, width, d));
}
void fragment() {
	float z = texture(depth_tex, SCREEN_UV).x;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, z, 1.0);
	vec3 p = (INV_VIEW_MATRIX * vec4(v.xyz / v.w, 1.0)).xyz;
	float on = step(0.00001, z);
	ALBEDO = vec3(ring(wave_bloom, p), ring(wave_tide, p), max(ring(wave_ember, p), ring(wave_dawn, p))) * on;
	ALPHA = 1.0;
}
