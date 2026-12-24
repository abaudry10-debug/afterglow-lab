class_name Scarf
extends MeshInstance3D
## A strip of cloth: nine points linked together, pulled by gravity, wind and the robot's own speed.

@export var anchor: Node3D
@export var length := 0.52
@export var width := 0.13
const N := 9
var _p := PackedVector3Array()
var _q := PackedVector3Array()
var _side := Vector3.RIGHT
var _time := 0.0
var _im := ImmediateMesh.new()


func _ready() -> void:
	top_level = true
	global_transform = Transform3D.IDENTITY
	mesh = _im
	_reset()


func _reset() -> void:
	_p.resize(N); _q.resize(N)
	for i in N:
		_p[i] = anchor.global_position - anchor.global_basis.z * 0.03 * i - Vector3.UP * length / N * i
		_q[i] = _p[i]


func _physics_process(delta: float) -> void:
	_time += delta
	if _p[0].distance_to(anchor.global_position) > 2.0:
		_reset()
	var gust := Vector3(sin(_time * 1.7) * 0.8, 0.5 + 0.5 * sin(_time * 3.1), cos(_time * 1.3) * 0.5) * 1.4 - anchor.global_basis.z * 3.4
	for i in range(1, N):
		var v := (_p[i] - _q[i]) * 0.94
		_q[i] = _p[i]
		_p[i] += v + (Vector3.DOWN * 4.0 + gust * (0.6 + 0.5 * sin(_time * 6.0 - i * 0.9))) * delta * delta
	var seg := length / (N - 1)
	for k in 6:
		_p[0] = anchor.global_position
		for i in range(1, N):
			var d := _p[i] - _p[i - 1]
			var fix := d * (1.0 - seg / maxf(d.length(), 0.001))
			if i > 1:
				_p[i - 1] += fix * 0.5
				_p[i] -= fix * 0.5
			else:
				_p[i] -= fix
			# stay out of the robot's back
			var c := anchor.global_transform.affine_inverse() * _p[i]
			if c.z > -0.05 * i:
				c.z = lerpf(c.z, -0.05 * i, 0.5)
				_p[i] = anchor.global_transform * c


func _process(_delta: float) -> void:
	_side = anchor.global_basis.x.normalized()
	_im.clear_surfaces()
	_im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	for i in N:
		var t := float(i) / (N - 1)
		var along := (_p[mini(N - 1, i + 1)] - _p[maxi(0, i - 1)]).normalized()
		var side := (_side - along * _side.dot(along)).normalized().rotated(along, 0.35 * sin(_time * 3.0 - t * 4.0) * t)
		var w := width * (0.55 + 0.45 * t)
		for s: float in [-0.5, 0.5]:
			_im.surface_set_normal(side.cross(along).normalized())
			_im.surface_set_uv(Vector2(s + 0.5, t))
			_im.surface_add_vertex(_p[i] + side * w * s)
	_im.surface_end()
