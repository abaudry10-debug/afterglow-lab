shader_type spatial;
render_mode diffuse_burley;
#include "life.gdshaderinc"
// The well's floating ball of water.
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform vec3 deep : source_color = vec3(0.03, 0.05, 0.16);
uniform vec3 color : source_color = vec3(0.50, 0.28, 1.0);
uniform vec3 edge : source_color = vec3(0.35, 0.75, 1.0);
instance uniform float charge : hint_range(0.0, 1.5) = 0.0;
void vertex() {
	float w = sin(VERTEX.y * 7.0 + TIME * 2.6) * cos(VERTEX.x * 6.0 - TIME * 2.1) + sin(VERTEX.z * 8.0 + TIME * 3.1);
	VERTEX += NORMAL * w * 0.008 * (0.5 + charge);
}
void fragment() {
	float f = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	vec3 n = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz;
	float s = texture(noise_tex, n.xy * 0.35 + TIME * 0.03).g + texture(noise_tex, n.zy * 0.3 - TIME * 0.02).r * 0.7;
	ALBEDO = deep;
	ROUGHNESS = 0.05;
	SPECULAR = 0.8;
	EMISSION = mix(color, edge, f) * (s * (0.06 + 1.9 * charge) + f * (0.25 + 2.0 * charge));
}
