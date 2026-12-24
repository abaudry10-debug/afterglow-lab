class_name Robot
extends CharacterBody3D
## Ember, the little explorer. Walks, jumps, and gives its spark away.

signal gave_spark(source: SparkSource)

@export var speed := 4.8
@export var jump_velocity := 6.2
@export var gravity := 17.0
@export var camera_rig: CameraRig
@export var water: Water

@onready var rig: Node3D = $Rig
@onready var body: Node3D = $Rig/Body
@onready var head: Node3D = $Rig/Head
@onready var eyes: Array[Node3D] = [$Rig/Head/EyeL, $Rig/Head/EyeR]
@onready var arm_l: Node3D = $Rig/ArmL
@onready var arm_r: Node3D = $Rig/ArmR
@onready var leg_l: Node3D = $Rig/LegL
@onready var leg_r: Node3D = $Rig/LegR
@onready var spark: MeshInstance3D = $Rig/Lantern/Spark
@onready var lantern_light: OmniLight3D = $Rig/Lantern/Light
@onready var hands_light: OmniLight3D = $Rig/HandsLight
@onready var carried: Node3D = $Rig/Carried

var target: SparkSource = null      ## the source within reach, if any
var busy := false
var facing := PI
var _phase := 0.0
var _gait := 0.0
var _coyote := 0.0
var _squash := 0.0
var _reach := 0.0                    ## 0 = arms down, 1 = arms towards the source
var _joy := 0.0
var hold := 0.0                      ## 1 = the spark is out of the lantern, floating between the hands
var patient := false                 ## keeps the spark in the lantern (used when filming)
var _bubble := 0.0
var cheer := 0.0                     ## 1 = both arms up: the Heart is open
var looks_at := Vector3.INF          ## the head turns to this point
var _time := 0.0
var _blink := 2.0
var _last_foot := 0
var _was_on_floor := true


func _ready() -> void:
	rig.rotation.y = facing
	World.finished.connect(func() -> void: create_tween().tween_property(self, "cheer", 1.0, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT))
	World.slept.connect(func(t: float) -> void: create_tween().tween_property(self, "cheer", 0.0, t * 0.5).set_trans(Tween.TRANS_SINE))


func _physics_process(delta: float) -> void:
	var stick := Vector2.ZERO if busy else Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var yaw := camera_rig.yaw if camera_rig else 0.0
	var wish := Vector3(stick.x, 0.0, stick.y).rotated(Vector3.UP, yaw) * speed
	var flat := Vector3(velocity.x, 0.0, velocity.z)
	flat = flat.move_toward(wish, (26.0 if stick != Vector2.ZERO else 20.0) * delta)
	velocity.x = flat.x
	velocity.z = flat.z
	_coyote = 0.12 if is_on_floor() else _coyote - delta
	if not is_on_floor():
		velocity.y -= gravity * delta
	if Input.is_action_just_pressed("jump") and _coyote > 0.0 and not busy:
		velocity.y = jump_velocity
		_coyote = 0.0
		_squash = -0.22
		Sound.play("jump", global_position)
	move_and_slide()
	if is_on_floor() and not _was_on_floor:
		_squash = 0.24
		_foot(1.0)
	_was_on_floor = is_on_floor()
	if flat.length() > 0.4:
		facing = lerp_angle(facing, atan2(flat.x, flat.z), 1.0 - exp(-11.0 * delta))
	if global_position.y < -12.0:
		global_position = Vector3(0, 5, 32)
	RenderingServer.global_shader_parameter_set(&"robot_pos", global_position)
	_find_target()
	if Input.is_action_just_pressed("interact") and target and not busy and is_on_floor():
		_give(target)
	# near a source that sleeps, the robot takes the spark in its hands: everything close by begins to stir
	var wants := 1.0 if target != null and not patient and not busy and flat.length() < 3.2 and cheer < 0.05 else 0.0
	hold = move_toward(hold, wants, delta * (2.6 if wants > hold else 7.0))
	var wide := 3.4 * maxf(hold, 1.0 if busy else 0.0)
	_bubble = move_toward(_bubble, wide, delta * (2.6 if wide > _bubble else 6.0))
	RenderingServer.global_shader_parameter_set(&"spark_reach", _bubble)
	Pebble.spark = _bubble
	Pebble.robot = global_position


func _find_target() -> void:
	target = null
	for s: SparkSource in get_tree().get_nodes_in_group("sources"):
		if not s.lit and s.global_position.distance_to(global_position) < s.reach_distance:
			target = s


func _give(source: SparkSource) -> void:
	busy = true
	var to := source.global_position - global_position
	var turn := create_tween()
	turn.tween_method(func(a: float) -> void: facing = lerp_angle(facing, atan2(to.x, to.z), a), 0.0, 1.0, 0.16)
	create_tween().tween_property(self, "_reach", 1.0, 0.24).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	Sound.play("charge", global_position)
	await get_tree().create_timer(0.26).timeout
	gave_spark.emit(source)
	source.receive(carried.global_position)
	hold = 0.0
	await get_tree().create_timer(source.FLIGHT).timeout
	_joy = 1.0
	_squash = 0.2
	await get_tree().create_timer(0.65).timeout
	create_tween().tween_property(self, "_reach", 0.0, 0.4).set_trans(Tween.TRANS_SINE)
	busy = false


func _foot(strength := 0.7) -> void:
	if global_position.y < 0.0 and water:
		water.step_at(global_position + Vector3(0, 0, 0), strength)
		Sound.play("splash", global_position)
	else:
		Sound.play("step", global_position)


## The walk is computed, not recorded: legs, arms, head and lantern follow the real speed.
func _process(delta: float) -> void:
	_time += delta
	var v := Vector2(velocity.x, velocity.z).length()
	_gait = lerpf(_gait, clampf(v / speed, 0.0, 1.0) if is_on_floor() else 0.0, 1.0 - exp(-10.0 * delta))
	_phase += delta * (5.0 + v * 1.75)
	var foot := int(floor(_phase / PI))
	if foot != _last_foot:
		_last_foot = foot
		if _gait > 0.35:
			_foot()
	var s := sin(_phase)
	var air := 0.0 if is_on_floor() else 1.0
	var breath := sin(_time * 2.1)
	leg_l.rotation.x = s * 0.85 * _gait - air * 0.5
	leg_r.rotation.x = -s * 0.85 * _gait + air * 0.35
	leg_l.position.y = 0.27 + maxf(0.0, -cos(_phase)) * 0.055 * _gait
	leg_r.position.y = 0.27 + maxf(0.0, cos(_phase)) * 0.055 * _gait
	var bob := absf(cos(_phase)) * 0.045 * _gait + breath * 0.006
	body.position.y = 0.47 + bob
	body.rotation = Vector3(0.13 * _gait, s * 0.10 * _gait, -s * 0.05 * _gait)
	head.position.y = 0.70 + bob * 1.25
	var look := 0.0
	var nod := 0.03 * breath
	if target or _reach > 0.0:
		nod -= 0.24 * maxf(_reach, 0.5)
	if looks_at != Vector3.INF:
		var to := looks_at - head.global_position
		look = clampf(angle_difference(facing, atan2(to.x, to.z)), -1.1, 1.1)
		nod -= clampf(atan2(to.y, Vector2(to.x, to.z).length()), -0.5, 0.7)
	head.rotation = head.rotation.lerp(Vector3(nod - 0.05 * _gait + 0.05 * absf(s) * _gait, look - s * 0.05 * _gait + 0.10 * sin(_time * 0.7) * (1.0 - _gait), 0.06 * sin(_time * 0.9) * (1.0 - _gait) + s * 0.04 * _gait), 1.0 - exp(-12.0 * delta))
	$Rig/Lantern.position.y = 0.56 + bob * 0.9 + 0.012 * sin(_phase * 2.0 - 0.7) * _gait
	$Rig/Lantern.rotation.x = -0.10 * _gait + 0.05 * sin(_phase * 2.0) * _gait
	var swing := s * 0.75 * _gait
	arm_l.rotation = Vector3(-swing - air * 0.9, 0, -0.16 - air * 0.7 - 0.02 * breath).lerp(Vector3(-1.75 - 0.1 * breath, 0.22, 0.12), _reach)
	arm_r.rotation = Vector3(swing - air * 0.9, 0, 0.16 + air * 0.7 + 0.02 * breath).lerp(Vector3(-1.75 + 0.1 * breath, -0.22, -0.12), _reach)
	arm_l.rotation = arm_l.rotation.lerp(Vector3(-1.30 - 0.06 * breath, 0.34, 0.20), hold * (1.0 - _reach))
	arm_r.rotation = arm_r.rotation.lerp(Vector3(-1.30 + 0.06 * breath, -0.34, -0.20), hold * (1.0 - _reach))
	var wave := sin(_time * 11.0) * 0.16
	arm_l.rotation = arm_l.rotation.lerp(Vector3(-0.25, 0, -2.55 + wave), cheer)
	arm_r.rotation = arm_r.rotation.lerp(Vector3(-0.25, 0, 2.55 + wave), cheer)
	arm_l.position.y = 0.555 + bob
	arm_r.position.y = 0.555 + bob
	_squash = lerpf(_squash, 0.0, 1.0 - exp(-9.0 * delta))
	_joy = maxf(0.0, _joy - delta * 1.6)
	var hop := absf(sin(_joy * PI * 2.0)) * 0.13 * _joy + absf(sin(_time * 7.0)) * 0.10 * cheer * (1.0 - _gait)
	rig.scale = Vector3(1.0 + _squash * 0.6, 1.0 - _squash, 1.0 + _squash * 0.6)
	rig.position.y = hop
	rig.rotation.y = facing
	_blink -= delta
	if _blink < -0.12:
		_blink = randf_range(1.6, 4.2)
	var lid := 0.12 if _blink < 0.0 else 1.0 - 0.45 * _joy
	for e in eyes:
		e.scale.y = lerpf(e.scale.y, lid, 0.6)
	# the lantern flares when the spark leaves
	var flare := 1.0 + 1.6 * _reach + 0.07 * sin(_time * 9.0) + 0.05 * sin(_time * 23.0)
	lantern_light.light_energy = 1.3 * flare * (1.0 - 0.7 * hold)
	$Rig/Lantern/BodyGlow.light_energy = 0.16 * flare
	spark.set_instance_shader_parameter("charge", 0.85 * flare)
	var glow := maxf(hold, _reach)
	hands_light.light_energy = 0.55 * glow
	carried.visible = hold > 0.02
	carried.position = Vector3(0, 0.44 + 0.15 * hold + 0.025 * sin(_time * 3.1), 0.52)
	carried.scale = Vector3.ONE * (0.15 + 0.85 * smoothstep(0.0, 1.0, hold)) * (1.0 + 0.10 * sin(_time * 13.0) + 0.07 * sin(_time * 21.0))
	$Rig/Carried/Dust.emitting = hold > 0.5
	spark.scale = Vector3.ONE * lerpf(1.0, 0.25, hold)
