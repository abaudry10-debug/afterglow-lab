@tool
class_name Waves
## The state of the world: four circles that grow. Shaders read them as global uniforms,
## scripts (lights, music, the Heart) read the same numbers here.

enum { BLOOM, TIDE, EMBER, DAWN }
const NAMES: Array[StringName] = [&"wave_bloom", &"wave_tide", &"wave_ember", &"wave_dawn"]
const COLORS: Array[Color] = [Color(0.10, 0.95, 0.88), Color(0.52, 0.32, 1.0), Color(1.0, 0.56, 0.16), Color(1.0, 0.70, 0.36)]
const FULL := 110.0
const START: Array[float] = [4.5, 7.0, 10.0, 11.0]    ## speed of the wave when it leaves, in m/s
const BOOST: Array[float] = [5.5, 8.0, 12.0, 13.0]    ## and how fast it accelerates, in m/s²: every source is quicker than the one before

static var origin: Array[Vector2] = [Vector2(0, 13), Vector2(17, -5), Vector2(-19, -9), Vector2(0, -30)]
static var radius: Array[float] = [0.0, 0.0, 0.0, 0.0]


static func set_radius(channel: int, r: float) -> void:
	radius[channel] = r
	RenderingServer.global_shader_parameter_set(NAMES[channel], Vector4(origin[channel].x, origin[channel].y, r, 0.0))


## Same formula as reach() in life.gdshaderinc.
static func reach(channel: int, p: Vector3, soft := 6.0) -> float:
	var r := radius[channel]
	return 0.0 if r <= 0.0 else 1.0 - smoothstep(r - soft, r, Vector2(p.x, p.z).distance_to(origin[channel]))


static func share(channel: int) -> float:
	return clampf(radius[channel] / 45.0, 0.0, 1.0)
