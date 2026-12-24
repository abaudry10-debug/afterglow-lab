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
	awake = smoothstep(0.0, 1.0, (Waves.share(0) + Waves.share(1) + Waves.share(2)) / 3.0)
	dawn = smoothstep(0.0, 1.0, clampf(Waves.radius[3] / 62.0, 0.0, 1.0))
	if environment == null or moon == null:
		return
	var e := environment.environment
	var sky: ShaderMaterial = e.sky.sky_material
	sky.set_shader_parameter("awake", awake)
	sky.set_shader_parameter("dawn", dawn)
	e.fog_light_color = Color(0.095, 0.165, 0.28).lerp(Color(0.10, 0.27, 0.47), awake).lerp(Color(0.30, 0.15, 0.32), dawn)
	e.fog_density = lerpf(lerpf(0.0120, 0.0085, awake), 0.0052, dawn)
	e.ambient_light_color = Color(0.30, 0.39, 0.58).lerp(Color(0.28, 0.44, 0.66), awake).lerp(Color(0.62, 0.46, 0.66), dawn)
	e.ambient_light_energy = lerpf(lerpf(1.75, 1.45, awake), 1.2, dawn)
	moon.light_color = Color(0.55, 0.70, 1.0).lerp(Color(1.0, 0.66, 0.42), dawn)
	moon.light_energy = lerpf(lerpf(2.0, 1.9, awake), 2.5, dawn)
	e.adjustment_saturation = lerpf(lerpf(0.74, 1.04, awake), 1.08, dawn)
