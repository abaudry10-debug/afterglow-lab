shader_type spatial;
render_mode diffuse_burley;
// A pebble that is not a pebble: ash-grey stone asleep, soft moss and warm cheeks awake.
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform sampler2D chisel : hint_normal, repeat_enable, filter_linear_mipmap;
uniform vec3 stone : source_color = vec3(0.46, 0.49, 0.54);
instance uniform vec3 coat : source_color = vec3(0.10, 0.50, 0.46);
instance uniform float life : hint_range(0.0, 1.0) = 0.0;
instance uniform float grain = 0.8;
varying vec3 local;
varying vec3 ln;
void vertex() { local = VERTEX; ln = NORMAL; }
void fragment() {
	vec3 b = pow(abs(normalize(ln)), vec3(4.0));
	b /= b.x + b.y + b.z;
	vec3 q = local * grain;
	vec4 n = texture(noise_tex, q.zy) * b.x + texture(noise_tex, q.xz) * b.y + texture(noise_tex, q.xy) * b.z;
	vec3 t = (texture(chisel, q.zy * 1.6) * b.x + texture(chisel, q.xz * 1.6) * b.y + texture(chisel, q.xy * 1.6) * b.z).xyz * 2.0 - 1.0;
	float moss = smoothstep(0.30, 0.75, n.r + local.y * 0.7);
	vec3 rock = stone * (0.62 + 0.62 * n.a);
	vec3 fur = mix(rock * vec3(0.55, 0.60, 0.80), coat * (0.45 + 1.2 * n.r), moss);
	ALBEDO = mix(rock * mix(1.0, 0.82, moss), fur, life) * (0.45 + 0.55 * COLOR.r);
	NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(t.x, 0.0, t.y, 0.0)).xyz * 0.45);
	ROUGHNESS = mix(0.85, 0.7, life);
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	EMISSION = mix(vec3(0.07, 0.08, 0.09), coat * 0.9 + 0.05, life) * rim * COLOR.r
		+ vec3(1.0, 0.36, 0.22) * COLOR.g * life * 0.9
		+ coat * n.g * n.g * life * 0.8;
	AO = COLOR.r;
}
