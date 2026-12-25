@tool
class_name Atmosphere
extends Node3D
## Sky, fog and light follow the state of the world: cold and restrained asleep, warm and rich awake.

@export var moon: DirectionalLight3D
@export var fill: DirectionalLight3D
@export var environment: WorldEnvironment
var dawn := 0.0
var awake := 0.0


func _process(_delta: float) -> void:
	awake = smoothstep(0.0, 1.0, Waves.share(0) * 0.62 + Waves.share(1) * 0.20 + Waves.share(2) * 0.18)
	var gold := smoothstep(0.0, 1.0, Waves.share(2)) * (1.0 - dawn)     # the third source warms the light of the whole valley
	dawn = smoothstep(0.0, 1.0, clampf(Waves.radius[3] / 62.0, 0.0, 1.0))
	if environment == null or moon == null:
		return
	var e := environment.environment
	var sky: ShaderMaterial = e.sky.sky_material
	sky.set_shader_parameter("awake", awake)
	sky.set_shader_parameter("dawn", dawn)
	sky.set_shader_parameter("gold", gold)
	e.fog_light_color = Color(0.42, 0.455, 0.505).lerp(Color(0.12, 0.31, 0.52), awake).lerp(Color(0.40, 0.30, 0.46), gold * 0.45).lerp(Color(0.62, 0.30, 0.34), dawn)
	e.fog_density = lerpf(lerpf(0.0170, 0.0085, awake), 0.0040, dawn)
	e.fog_aerial_perspective = 0.30 * dawn                                # far cliffs take the colour of the sky behind them
	e.ambient_light_color = Color(0.62, 0.67, 0.75).lerp(Color(0.30, 0.47, 0.70), awake).lerp(Color(0.60, 0.48, 0.62), gold * 0.5).lerp(Color(0.78, 0.56, 0.66), dawn)
	e.ambient_light_energy = lerpf(lerpf(0.80, 1.70, awake), 1.45, dawn)
	moon.light_color = Color(0.93, 0.96, 1.0).lerp(Color(0.55, 0.72, 1.0), awake).lerp(Color(1.0, 0.72, 0.40), maxf(gold * 0.75, dawn))
	moon.light_energy = lerpf(lerpf(1.35, 2.1, awake) + gold * 0.7, 3.2, dawn)
	e.adjustment_saturation = lerpf(1.0, 1.08, dawn)
