class_name SparkSource
extends Node3D
## An ancient energy source. The robot's spark flies in, the source wakes, the wave starts.

const FLIGHT := 0.36

@export_enum("Bloom", "Tide", "Ember") var channel := 0
@export var line: EnergyLine
@export var line_time := 2.6
@export var reach_distance := 3.4
@export var spinning: Array[Node3D] = []          ## parts that turn once awake
@export var spin_axis: Array[Vector3] = []
@export var asleep_pose: Array[Vector3] = []      ## rotation of each part while asleep, in radians
@export var lift := 0.35

var lit := false
var wake := 0.0
var _time := 0.0
var _speed := 0.0
var _rest_y := 0.0

@onready var floating: Node3D = $Floating
@onready var light: OmniLight3D = $Light
@onready var burst: GPUParticles3D = $Burst
@onready var rise: GPUParticles3D = $Rise
@onready var shock: MeshInstance3D = $Shock
@onready var bolt: MeshInstance3D = $Bolt


func _ready() -> void:
	add_to_group("sources")
	_rest_y = floating.position.y
	shock.visible = false
	bolt.visible = false
	_pose()
	World.slept.connect(_sleep)


func _sleep(time: float) -> void:
	lit = false
	rise.emitting = false
	var tw := create_tween().set_parallel()
	tw.tween_property(self, "wake", 0.0, time)
	tw.tween_property(light, "light_energy", 0.0, time)
	for i in spinning.size():
		if i < asleep_pose.size():
			tw.tween_property(spinning[i], "quaternion", Quaternion.from_euler(asleep_pose[i]), time).set_trans(Tween.TRANS_SINE)
	if line:
		tw.tween_property(line, "progress", 0.0, time * 0.8)


func receive(from: Vector3) -> void:
	lit = true
	bolt.visible = true
	$Bolt/Trail.emitting = true
	var goal := floating.global_position
	var top := (from + goal) * 0.5 + Vector3.UP * 0.9
	var tw := create_tween()
	tw.tween_method(func(t: float) -> void: bolt.global_position = from.lerp(top, t).lerp(top.lerp(goal, t), t), 0.0, 1.0, FLIGHT).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
	tw.tween_callback(_ignite)


func _ignite() -> void:
	bolt.visible = false
	$Bolt/Trail.emitting = false
	World.awaken(channel)
	burst.restart()
	burst.emitting = true
	rise.emitting = true
	shock.visible = true
	_speed = 14.0
	Sound.play(["bloom", "tide", "ember"][channel], global_position)
	get_tree().call_group("camera_rig", "shake", 0.55)
	create_tween().tween_property(self, "wake", 1.0, 0.7).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	light.light_energy = 4.2
	create_tween().tween_property(light, "light_energy", 2.4, 1.1).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	if line:
		await get_tree().create_timer(0.35).timeout
		await line.run(line_time).finished
		World.energy_arrived.emit(channel)


func _process(delta: float) -> void:
	_time += delta
	_speed = lerpf(_speed, 0.7 * wake, 1.0 - exp(-1.6 * delta))
	floating.position.y = _rest_y + lift * wake + 0.05 * sin(_time * 1.3) * (0.25 + wake)
	for i in spinning.size():
		if wake > 0.0:
			spinning[i].rotate_object_local(spin_axis[i].normalized(), _speed * delta * (1.0 - 0.28 * i))
	for m in floating.find_children("*", "MeshInstance3D", true, false):
		m.set_instance_shader_parameter("charge", minf(1.0, wake))
	if shock.visible:
		var r := Waves.radius[channel]
		shock.scale = Vector3(r, 2.2 + r * 0.05, r)
		shock.material_override.set_shader_parameter("power", 1.5 * exp(-r / 11.0))
		shock.visible = r < 60.0


func _pose() -> void:
	for i in spinning.size():
		if i < asleep_pose.size():
			spinning[i].rotation = asleep_pose[i]
