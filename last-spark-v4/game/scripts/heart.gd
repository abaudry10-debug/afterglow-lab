class_name Heart
extends Node3D
## The central structure. Each source lights one ring; with all three, the Heart opens.

signal opened

const TILT: Array[Vector3] = [Vector3(0.10, 0.12, 0.16), Vector3(1.05, 0.30, 0.25), Vector3(1.30, -0.50, -0.45)]

@onready var rings: Array[Node3D] = [$Core/RingA, $Core/RingB, $Core/RingC]
@onready var core: Node3D = $Core
@onready var star: MeshInstance3D = $Core/Star
@onready var light: OmniLight3D = $Core/Light
@onready var beam: MeshInstance3D = $Beam
@onready var shock: MeshInstance3D = $Shock

var charge: Array[float] = [0.0, 0.0, 0.0]
var open := 0.0                 ## 0 = closed flower, 1 = open
var ignition := 0.0
var awake := false
var tremble := 0.0              ## 0 to 1 just before it opens
var _spin: Array[float] = [0.0, 0.0, 0.0]
var _time := 0.0
var sparks := 0                 ## how many energies have arrived
var awake_in := -1.0:        ## opens after this delay (used when filming)
	set(v):
		awake_in = v
		if v >= 0.0: get_tree().create_timer(v).timeout.connect(awaken)


func _ready() -> void:
	World.energy_arrived.connect(_on_energy)
	shock.visible = false
	World.slept.connect(_sleep)
	_update(0.0)


func _sleep(time: float) -> void:
	awake = false
	sparks = 0
	$Embers.emitting = false
	var from := charge.duplicate()
	create_tween().tween_method(func(k: float) -> void: for i in 3: charge[i] = from[i] * k, 1.0, 0.0, time)
	create_tween().tween_property(self, "open", 0.0, time).set_trans(Tween.TRANS_SINE)
	create_tween().tween_property(self, "ignition", 0.0, time * 0.9).set_trans(Tween.TRANS_SINE)


func _on_energy(_channel: int) -> void:
	light_ring(sparks)
	sparks += 1
	if sparks == 3:
		await wait(0.7)
		awaken()


func light_ring(i: int) -> void:
	Sound.play("ring", global_position)
	create_tween().tween_method(func(v: float) -> void: charge[i] = v, 0.0, 1.0, 1.1).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func wait(time: float) -> Signal:
	return get_tree().create_timer(time).timeout


func awaken() -> void:
	awake = true
	Sound.play("heart", global_position)
	for g in [$Gather, $GatherBloom, $GatherTide]: g.emitting = true      # the three energies come together
	create_tween().tween_property(self, "tremble", 1.0, 1.5).from(0.0).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	for k in 5:   # the ground trembles harder and harder
		get_tree().create_timer(0.28 * k).timeout.connect(func() -> void: get_tree().call_group("camera_rig", "shake", 0.22 + 0.06 * k))
	var tw := create_tween()
	tw.tween_property(self, "open", 1.0, 2.4).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	tw.parallel().tween_property(self, "ignition", 0.35, 1.5).set_trans(Tween.TRANS_SINE)
	tw.parallel().tween_callback(_blast).set_delay(1.5)


func _blast() -> void:
	World.awaken(Waves.DAWN)
	tremble = 0.0
	ignition = 1.6
	create_tween().tween_property(self, "ignition", 1.0, 1.4).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	for g in [$Gather, $GatherBloom, $GatherTide]: g.emitting = false
	$Burst.restart()
	$Burst.emitting = true
	$Embers.emitting = true
	shock.visible = true
	get_tree().call_group("camera_rig", "shake", 0.8)
	opened.emit()
	World.finished.emit()


func _process(delta: float) -> void:
	_time += delta
	_update(delta)


func _update(delta: float) -> void:
	for i in 3:
		var full := charge[i]
		_spin[i] += delta * (0.10 * full + ignition * 0.55) * [1.0, -1.35, 1.7][i]
		var pose := TILT[i].lerp([Vector3(0, 0, 0), Vector3(0.0, 0.62, 0.0), Vector3(0.62, 0.0, 0.0)][i], smoothstep(0.0, 1.0, ignition))
		var b := Basis.from_euler(pose)
		b = b * Basis([Vector3.BACK, Vector3.UP, Vector3.RIGHT][i], _spin[i]) if i > 0 else b * Basis(Vector3.BACK, _spin[i])
		b = b * Basis(Vector3.RIGHT, sin(_time * 47.0 + i * 2.1) * 0.022 * tremble) * Basis(Vector3.UP, sin(_time * 39.0 + i) * 0.022 * tremble)
		rings[i].transform = Transform3D(b, Vector3(0, [0.0, -0.7, -1.2][i] * (1.0 - maxf(full, ignition)), 0))
		rings[i].set_instance_shader_parameter("charge", clampf(full + ignition, 0.0, 1.0))
	core.position.y = 14.0 + 0.25 * sin(_time * 0.6) * ignition
	for i in 12:
		var p: Node3D = $Core/Flower.get_child(i)
		p.get_child(0).rotation.z = -lerpf(-0.12, 0.62 if i % 2 == 0 else 1.02, open) - 0.03 * sin(_time * 1.3 + i) * open - 0.07 * absf(sin(_time * 31.0 + i * 1.9)) * tremble
	$Core/Flower.rotation.y += delta * 0.15 * open
	star.scale = Vector3.ONE * (0.42 + 0.95 * ignition)
	star.set_instance_shader_parameter("charge", 0.03 + 1.1 * ignition)
	light.light_energy = 13.0 * ignition
	light.visible = ignition > 0.01
	beam.visible = ignition > 0.4
	beam.material_override.set_shader_parameter("power", 0.55 * smoothstep(0.4, 1.0, ignition) * minf(ignition, 1.3))
	beam.scale = Vector3(0.5 + 0.5 * ignition, 1.0, 0.5 + 0.5 * ignition)
	if shock.visible:
		var r := Waves.radius[Waves.DAWN]
		shock.scale = Vector3(r, 5.0 + r * 0.08, r)
		shock.material_override.set_shader_parameter("power", 1.8 * exp(-r / 22.0))
		shock.visible = r < 90.0
