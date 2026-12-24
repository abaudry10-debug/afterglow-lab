shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
uniform vec3 color : source_color = vec3(1.0, 0.55, 0.15);
uniform float whiten : hint_range(0.0, 1.0) = 1.0;
uniform float power : hint_range(0.0, 30.0) = 6.0;
instance uniform float charge : hint_range(0.0, 2.0) = 1.0;
void fragment() {
	float f = clamp(dot(NORMAL, VIEW), 0.0, 1.0);
	ALBEDO = mix(color, vec3(1.0, 0.95, 0.85), f * f * min(charge, 1.0) * whiten) * power * charge * (0.9 + 0.1 * sin(TIME * 7.0));
}
