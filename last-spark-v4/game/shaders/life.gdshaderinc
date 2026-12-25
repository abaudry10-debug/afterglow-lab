// The whole world listens to four waves. Each one is a circle that grows when the robot gives a spark:
//   xy = where it started (world x, z)      z = how far it has travelled, in metres
global uniform vec4 wave_bloom; // plants, crystals, ground veins
global uniform vec4 wave_tide;  // water, mushrooms
global uniform vec4 wave_ember; // ruins, golden flowers
global uniform vec4 wave_dawn;  // the Heart
global uniform vec3 robot_pos;
global uniform float spark_reach; // the spark in the robot's hands already stirs what is around it, up to this distance

vec4 wave_of(int channel) {
	return channel == 0 ? wave_bloom : channel == 1 ? wave_tide : channel == 2 ? wave_ember : wave_dawn;
}

// Every plant asks one question: has the wave reached me?   0 = asleep, 1 = awake
float reach(vec4 wave, vec3 me, float soft) {
	float away = distance(me.xz, wave.xy);
	return 1.0 - smoothstep(wave.z - soft, wave.z, away);
}

// The bright edge that runs ahead of the change.
float front(vec4 wave, vec3 p, float width) {
	float d = wave.z - distance(p.xz, wave.xy);
	return wave.z <= 0.0 || d < 0.0 ? 0.0 : exp(-d / width) * smoothstep(0.0, 0.5, d) * (1.0 - smoothstep(60.0, 100.0, wave.z));
}

// Life lent by the spark while the robot holds it: a small bubble around the robot.
float near_spark(vec3 p) {
	return spark_reach <= 0.05 ? 0.0 : 1.0 - smoothstep(spark_reach * 0.55, spark_reach, distance(p, robot_pos + vec3(0.0, 0.3, 0.0)));
}

// Awake because of its own wave, of the dawn, or of the spark close by.
float waking(vec4 wave, vec3 me) {
	return max(max(reach(wave, me, 6.0), reach(wave_dawn, me, 6.0)), near_spark(me) * 0.8);
}

// The sleeping world is made of pale ash: the same shapes, without their colour.
vec3 ash(vec3 c, float light) {
	return vec3(0.80, 0.86, 0.95) * light * (0.55 + 1.1 * dot(c, vec3(0.30, 0.55, 0.15)));
}
