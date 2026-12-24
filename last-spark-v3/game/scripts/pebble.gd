class_name Pebble
extends Node3D
## Looks like a stone. When the wave of its source passes, it opens its eyes, pops out of the ground and turns to the robot.
## The big one behind the Heart is the same creature, sixteen times larger.

@export_enum("Bloom", "Tide", "Ember", "Dawn") var channel := 0
@export var coat := Color(0.10, 0.50, 0.46)
@export var buried := 0.20            ## how deep it sits while asleep
@export var lazy := 1.0               ## 1 = jumps for joy, 0 = only opens its eyes and rises
@export var seed_time := 0.0

@onready var body: Node3D = $Body
@onready var eyes: Array[Node3D] = [$Body/EyeL, $Body/EyeR]
var life := 0.0
var _up := 0.0                        ## 0 = lying in the ground, 1 = standing
var _since := 0.0
var _time := 0.0
var _yaw := 0.0


func _ready() -> void:
	_time = seed_time
	_yaw = rotation.y
	for m in find_children("*", "MeshInstance3D", true, false):
		if m.get_meta("coat", false):
			m.set_instance_shader_parameter("coat", coat)
			m.set_instance_shader_parameter("grain", 0.8 if lazy > 0.5 else 1.7)
	_pose(0.0)


func _process(delta: float) -> void:
	_time += delta
	var near := 0.0
	if channel != 3 and Pebble.spark > 0.05:
		near = 1.0 - smoothstep(Pebble.spark * 0.75, Pebble.spark * 1.15, global_position.distance_to(Pebble.robot))
	life = maxf(Waves.reach(channel, global_position, 5.0 if lazy > 0.5 else 14.0), near)
	_since = _since + delta if life > 0.5 else 0.0
	_pose(delta)


static var spark := 0.0
static var robot := Vector3.ZERO


func _pose(delta: float) -> void:
	_up = move_toward(_up, 1.0 if life > 0.5 else 0.0, delta * (3.2 if lazy > 0.5 else 1.15))
	var rise := smoothstep(0.0, 1.0, _up) + 0.22 * sin(_up * PI)
	# hops: two for joy, then one now and then
	var beat := fmod(_time * 1.15 + seed_time * 3.7, 4.2)
	var hop := 0.0
	if _since > 0.0 and _since < 1.3: hop = absf(sin(_since / 1.3 * PI * 2.0)) * 0.42
	elif _since > 0.0 and beat < 0.55: hop = sin(beat / 0.55 * PI) * 0.24
	hop *= lazy
	var breath := sin(_time * 2.3) * 0.025 * lerpf(0.4, 1.0, life)
	var squash := breath + (0.16 * sin(_up * PI) if life > 0.5 else 0.0) - hop * 0.18
	body.position.y = lerpf(0.26 - buried, 0.36, rise) + hop
	body.scale = Vector3(1.0 + squash, 1.0 - squash, 1.0 + squash)
	body.rotation.z = lerpf(0.10, 0.05 * sin(_time * 1.7), _up)
	if life > 0.5 and lazy > 0.5:
		var to := Pebble.robot - global_position
		_yaw = lerp_angle(_yaw, atan2(to.x, to.z), 1.0 - exp(-5.0 * delta))
		rotation.y = _yaw
	var blink := 0.08 if fmod(_time + seed_time, 3.4) < 0.11 else 1.0
	for e in eyes:
		e.scale.y = lerpf(0.10, blink, smoothstep(0.25, 0.75, _up))
		e.get_child(0).visible = _up > 0.6
	for m in find_children("*", "MeshInstance3D", true, false):
		if m.get_meta("coat", false):
			m.set_instance_shader_parameter("life", life)
	$Body/Sprout.scale = Vector3.ONE * lerpf(0.35, 1.0, rise)
	$Body/Sprout.rotation = Vector3(lerpf(1.1, 0.0, rise) + 0.08 * sin(_time * 2.9), 0, 0.10 * sin(_time * 2.1))
	$Feet.visible = _up > 0.3
	$Feet.position.y = 0.36 + hop
