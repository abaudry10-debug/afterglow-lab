// The whole world listens to four waves. Each one is a circle that grows when the robot gives a spark:
//   xy = where it started (world x, z)      z = how far it has travelled, in metres
global uniform vec4 wave_bloom; // plants, crystals, ground veins
global uniform vec4 wave_tide;  // water, mushrooms
global uniform vec4 wave_ember; // ruins, golden flowers
global uniform vec4 wave_dawn;  // the Heart
global uniform vec3 robot_pos;

vec4 wave_of(int channel) {
	return channel == 0 ? wave_bloom : channel == 1 ? wave_tide : channel == 2 ? wave_ember : wave_dawn;
}

// 0 = asleep, 1 = awake. "soft" is the width of the waking zone.
float reach(vec4 wave, vec3 p, float soft) {
	return wave.z <= 0.0 ? 0.0 : 1.0 - smoothstep(wave.z - soft, wave.z, distance(p.xz, wave.xy));
}

// The bright edge that runs ahead of the change.
float front(vec4 wave, vec3 p, float width) {
	float d = wave.z - distance(p.xz, wave.xy);
	return wave.z <= 0.0 || d < 0.0 ? 0.0 : exp(-d / width) * smoothstep(0.0, 0.5, d) * (1.0 - smoothstep(60.0, 100.0, wave.z));
}
