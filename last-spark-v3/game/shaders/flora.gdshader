shader_type spatial;
render_mode cull_disabled, diffuse_burley;
#include "life.gdshaderinc"

uniform int channel : hint_range(0, 3) = 0;
group_uniforms asleep;
uniform vec3 sleep_color : source_color = vec3(0.10, 0.15, 0.24);
uniform float sleep_size : hint_range(0.1, 1.0) = 0.55;
uniform float droop : hint_range(0.0, 1.0) = 0.25;
uniform float fold : hint_range(0.0, 1.0) = 0.0;       // big caps close like an umbrella around their own axis (UV2)
group_uniforms awake;
uniform vec3 body_color : source_color = vec3(0.05, 0.28, 0.34);
uniform vec3 glow_a : source_color = vec3(0.05, 0.85, 0.80);
uniform vec3 glow_b : source_color = vec3(0.35, 0.45, 1.0);
uniform float glow : hint_range(0.0, 12.0) = 2.2;
group_uniforms shape;
uniform float wind : hint_range(0.0, 0.6) = 0.10;
uniform float gills : hint_range(0.0, 1.0) = 0.0;
uniform float pattern : hint_range(0.0, 2.0) = 0.0;    // veins and spots on the big caps
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
uniform float petals : hint_range(0.0, 1.0) = 0.0;
uniform float flat_normal : hint_range(0.0, 1.0) = 0.0;

varying float life;
varying float flash;
varying float hue;
varying vec3 wpos;

void vertex() {
	vec3 origin = MODEL_MATRIX[3].xyz;
	vec4 wave = wave_of(channel);
	hue = fract(sin(dot(origin.xz, vec2(12.98, 78.23))) * 43758.5);
	life = max(reach(wave, origin + vec3(hue * 2.0, 0.0, 0.0), 7.0), near_spark(origin) * step(fold, 0.01));
	float open = life + 0.38 * sin(life * PI) * life;   // a little overshoot: things spring open
	if (petals > 0.0) {
		vec2 d = UV2 * 2.0 - 1.0;
		vec3 dir = vec3(d.x, 0.0, d.y);
		float a = (1.0 - open) * 1.25 * COLOR.b;
		vec3 c = vec3(0.0, VERTEX.y - dot(VERTEX, dir) * 0.2, 0.0);
		float r = dot(VERTEX, dir);
		if (length(d) > 0.5) VERTEX += dir * r * (cos(a) - 1.0) + vec3(0.0, r * sin(a), 0.0);
	}
	if (fold > 0.0) {
		vec2 axis = (UV2 - 0.5) * 16.0;
		vec2 d = VERTEX.xz - axis;
		float shut = (1.0 - open) * fold;
		VERTEX.y -= shut * length(d) * 0.62;
		VERTEX.xz = axis + d * (1.0 - 0.66 * shut);
	}
	VERTEX *= mix(sleep_size, 1.0, open);
	VERTEX.y -= (1.0 - life) * droop * COLOR.b * COLOR.b * max(VERTEX.y, 0.0);
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float gust = sin(TIME * 1.1 + w.x * 0.35 + w.z * 0.22) + 0.5 * sin(TIME * 2.3 + w.x * 1.3 + COLOR.a * 6.0);
	float amp = wind * COLOR.b * COLOR.b * (0.35 + 0.65 * life);
	w.xz += vec2(gust, 0.6 * cos(TIME * 0.9 + w.z * 0.4 + COLOR.a * 5.0)) * amp;
	// the wave itself bends everything outwards as it passes
	flash = front(wave, origin, 2.2);
	w.xz += normalize(origin.xz - wave.xy + 0.001) * flash * COLOR.b * 0.45;
	// and so does the robot walking through
	vec2 away = w.xz - robot_pos.xz;
	float near = (1.0 - smoothstep(0.2, 0.9, length(away))) * step(abs(origin.y - robot_pos.y), 1.2) * step(petals, 0.5);
	w.xz += normalize(away + 0.001) * near * COLOR.b * 0.35 * step(wind, 0.3);
	wpos = w;
	VERTEX = (inverse(MODEL_MATRIX) * vec4(w, 1.0)).xyz;
	if (flat_normal > 0.0) NORMAL = normalize(mix(NORMAL, vec3(0.0, 1.0, 0.0), flat_normal));
}

void fragment() {
	float rays = mix(1.0, 0.62 + 0.38 * pow(abs(sin(UV.x * PI * 60.0)), 2.0), gills);
	vec3 tint = mix(glow_a, glow_b, clamp(hue * 0.75 + COLOR.a * 0.35 - 0.05, 0.0, 1.0));
	float rim = pow(1.0 - abs(dot(NORMAL, VIEW)), 3.0);
	ALBEDO = mix(ash(sleep_color, 0.62), body_color, life) * (0.75 + 0.5 * COLOR.a) * (0.45 + 0.55 * COLOR.r);
	ROUGHNESS = 0.62;
	SPECULAR = 0.35;
	BACKLIGHT = mix(vec3(0.10, 0.11, 0.12), tint * 0.25, life);
	float beat = 0.88 + 0.12 * sin(TIME * 1.4 + hue * 6.28 + wpos.y);
	EMISSION = tint * COLOR.g * rays * life * glow * beat
		+ mix(vec3(0.10, 0.12, 0.15), tint * 0.27, life) * rim * COLOR.r
		+ (tint + 0.15) * flash * (0.35 + 1.4 * COLOR.g);
	if (pattern > 0.0) {
		vec2 q = vec2(UV.x * 5.0, UV.y * 0.9) + hue * 7.0;
		vec4 t = texture(noise_tex, wpos.xz * 0.13 + wpos.y * 0.05);
		float streak = texture(noise_tex, vec2(floor(UV.x * 90.0) * 0.137, 0.2)).r;
		float spots = smoothstep(0.55, 0.95, texture(noise_tex, wpos.xz * 0.075 + hue).b);
		ALBEDO *= 0.55 + 0.9 * t.r * mix(1.0, streak * 1.4, 0.5);
		EMISSION += tint * pattern * (t.g * t.g * 1.1 + spots * 1.3) * (life + flash) * smoothstep(0.0, 0.5, UV.y + 0.25);
	}
	AO = COLOR.r;
}
