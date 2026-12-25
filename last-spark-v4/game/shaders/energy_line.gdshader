shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// Energy running along a carved channel, from a source to the Heart.
uniform vec3 color : source_color = vec3(0.1, 0.9, 0.9);
uniform float progress : hint_range(0.0, 1.0) = 0.0;
uniform float len = 40.0;
uniform float strength : hint_range(0.0, 8.0) = 2.0;

void fragment() {
	float t = UV.y, s = t * len, x = abs(UV.x - 0.5) * 2.0;
	float lit = step(t, progress);
	float head = exp(-max(0.0, (progress - t) * len) * 0.55) * lit * step(progress, 0.999);
	float line = smoothstep(0.16, 0.04, x);
	float glyph = smoothstep(0.42, 0.50, x) * smoothstep(0.74, 0.66, x) * step(0.5, fract(s * 0.9)) * step(0.25, fract(s * 0.225));
	float packet = pow(0.5 + 0.5 * sin(s * 0.9 - TIME * 4.5), 10.0);
	float halo = exp(-x * x * 5.0) * (1.0 - x);
	float e = lit * (line * (0.55 + 1.6 * packet) + glyph * (0.35 + 0.5 * packet) + halo * (0.10 + 0.25 * packet)) + head * (halo * 2.5 + line * 4.0);
	ALBEDO = color * e * strength * smoothstep(0.0, 0.02, t);
}
