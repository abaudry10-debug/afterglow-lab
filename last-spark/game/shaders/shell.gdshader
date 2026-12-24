shader_type spatial;
// The robot's painted shell: cream paint, worn edges, a warm bounce from its own lantern.
uniform vec3 paint : source_color = vec3(0.86, 0.82, 0.74);
uniform vec3 worn : source_color = vec3(0.35, 0.36, 0.42);
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform float rough : hint_range(0.0, 1.0) = 0.42;
uniform float metal : hint_range(0.0, 1.0) = 0.0;
uniform float rim_power : hint_range(0.0, 2.0) = 0.35;
varying vec3 local;
void vertex() { local = VERTEX; }
void fragment() {
	float n = texture(noise_tex, local.xy * 1.6 + local.z * 1.1).r, f = texture(noise_tex, local.zy * 5.0 + local.x * 3.0).a;
	float wear = smoothstep(0.74, 0.86, n * 0.62 + f * 0.45);
	ALBEDO = mix(paint, worn, wear * 0.7) * (0.5 + 0.5 * COLOR.r) * (0.9 + 0.2 * f);
	ROUGHNESS = mix(rough, 0.65, wear);
	METALLIC = metal;
	AO = COLOR.r;
	EMISSION = vec3(0.45, 0.62, 1.0) * pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0) * rim_power * COLOR.r;
}
