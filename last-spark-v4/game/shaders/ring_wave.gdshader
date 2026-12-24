shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// Shock wave: an open cylinder that grows with the wave radius.
uniform vec3 color : source_color = vec3(0.1, 0.9, 0.9);
uniform float power : hint_range(0.0, 8.0) = 1.0;
uniform sampler2D noise_tex : repeat_enable;
void fragment() {
	float h = 1.0 - UV.y;
	float n = texture(noise_tex, vec2(UV.x * 6.0, h * 0.3 - TIME * 0.4)).r;
	float a = pow(1.0 - h, 3.0) * smoothstep(0.25, 0.7, n + (1.0 - h) * 0.35);
	ALBEDO = color * (a + exp(-h * 22.0) * 2.0) * power;
}
