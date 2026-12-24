shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
uniform vec3 color : source_color = vec3(1.0, 0.6, 0.25);
uniform float power : hint_range(0.0, 8.0) = 0.0;
uniform sampler2D noise_tex : repeat_enable;
void fragment() {
	float f = pow(clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.5);
	float h = 1.0 - UV.y;
	float n = texture(noise_tex, vec2(UV.x * 2.0, h * 1.2 - TIME * 0.35)).r;
	ALBEDO = mix(color, vec3(1.0, 0.92, 0.8), f * 0.6) * f * (0.6 + 0.8 * n) * power * smoothstep(1.0, 0.35, h);
}
