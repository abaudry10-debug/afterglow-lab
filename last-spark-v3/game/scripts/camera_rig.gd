class_name CameraRig
extends Node3D
## Third-person camera: follows softly, never goes through the ground or the ruins.

@export var target: Node3D
@export var distance := 4.9
@export var eye_height := 1.85
@export var sensitivity := 0.0026

var yaw := 0.0
var pitch := -0.04
var trauma := 0.0
var _time := 0.0
@onready var arm: SpringArm3D = $Arm
@onready var camera: Camera3D = $Arm/Camera


func _ready() -> void:
	arm.add_excluded_object(target.get_rid())
	global_position = target.global_position + Vector3.UP * eye_height
	if DisplayServer.get_name() != "headless" and not Director.filming:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and (Input.mouse_mode == Input.MOUSE_MODE_CAPTURED or Director.filming):
		yaw -= event.screen_relative.x * sensitivity
		pitch = clampf(pitch - event.screen_relative.y * sensitivity, -0.95, 0.42)
	elif event is InputEventMouseButton and event.pressed:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	elif event.is_action_pressed("ui_cancel"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func shake(amount: float) -> void:
	trauma = minf(1.0, trauma + amount)


func _process(delta: float) -> void:
	_time += delta
	var stick := Vector2(Input.get_joy_axis(0, JOY_AXIS_RIGHT_X), Input.get_joy_axis(0, JOY_AXIS_RIGHT_Y))
	if stick.length() > 0.15:
		yaw -= stick.x * 2.4 * delta
		pitch = clampf(pitch - stick.y * 1.6 * delta, -0.95, 0.42)
	var goal := target.global_position + Vector3.UP * eye_height
	global_position = global_position.lerp(goal, 1.0 - exp(-9.0 * delta))
	rotation = Vector3(pitch, yaw, 0.0)
	arm.spring_length = distance
	trauma = maxf(0.0, trauma - delta * 0.9)
	var a := trauma * trauma * 0.035
	camera.rotation = Vector3(sin(_time * 31.0) * a, sin(_time * 27.0 + 1.0) * a, sin(_time * 23.0 + 2.0) * a * 0.6)
