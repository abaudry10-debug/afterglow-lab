@tool
class_name Land
extends Node3D
## The valley: one height function, shared by the ground, the plants and the energy lines.

@export_range(0.0, 1.0) var relief := 1.0:
	set(v): relief = v; _rebuild_later()
@export_range(0.4, 4.0) var cell := 0.6:
	set(v): cell = v; _rebuild_later()
@export var extent := 84.0
@export var material: Material

const PATHS: Array = [
	[Vector2(0, 40), Vector2(1.2, 27), Vector2(0, 13), Vector2(-0.6, 4), Vector2(0, -20)],
	[Vector2(0, 12), Vector2(8, 7.5), Vector2(13.5, 2), Vector2(17, -5)],
	[Vector2(0, 12), Vector2(-9, 8), Vector2(-14.5, 0.5), Vector2(-19, -9)]]

static var _noise: FastNoiseLite
var _built: MeshInstance3D
var _pending := false


static func noise(x: float, z: float) -> float:
	if _noise == null:
		_noise = FastNoiseLite.new()
		_noise.seed = 7
		_noise.frequency = 1.0
		_noise.fractal_octaves = 3
	return _noise.get_noise_2d(x, z)


static func path_distance(x: float, z: float) -> float:
	var p := Vector2(x, z)
	var best := 1e9
	for line in PATHS:
		for i in line.size() - 1:
			best = minf(best, p.distance_to(Geometry2D.get_closest_point_to_segment(p, line[i], line[i + 1])))
	return best


static func height(x: float, z: float) -> float:
	var n := noise(x * 0.045, z * 0.045)
	var p := Vector2(x, z)
	var h := 0.75 + n * 0.9 + noise(x * 0.17 + 40.0, z * 0.17) * 0.22
	h += 2.3 * smoothstep(20.0, 33.0, z)                                    # the ledge where the robot wakes up
	var lagoon := pow(x / 18.0, 2.0) + pow((z + 13.0) / 16.0, 2.0) + n * 0.35
	h = lerpf(h, -0.45, 1.0 - smoothstep(0.72, 1.18, lagoon))
	h = lerpf(h, 0.18, 1.0 - smoothstep(9.0, 12.5, p.distance_to(Vector2(0, -30))))
	h = lerpf(h, 1.0, 1.0 - smoothstep(2.6, 6.5, p.distance_to(Vector2(0, 13))))
	h = lerpf(h, 0.42, 1.0 - smoothstep(2.8, 5.5, p.distance_to(Vector2(17, -5))))
	h = lerpf(h, 1.9, 1.0 - smoothstep(4.2, 6.6, p.distance_to(Vector2(-19, -9))))
	var a := atan2(z, x)
	var rim := Vector2(x * 1.08, z + 3.0).length() + 3.0 * sin(a * 3.0 + 1.0) + n * 5.0
	h += pow(smoothstep(37.0, 66.0, rim), 1.35) * (15.0 + 9.0 * noise(x * 0.03 + 9.0, z * 0.03))
	return h


static func normal(x: float, z: float) -> Vector3:
	var e := 0.35
	return Vector3(height(x - e, z) - height(x + e, z), 2.0 * e, height(x, z - e) - height(x, z + e)).normalized()


func _ready() -> void:
	rebuild()


func _rebuild_later() -> void:
	if is_inside_tree() and not _pending:
		_pending = true
		rebuild.call_deferred()


func rebuild() -> void:
	_pending = false
	var n := int(extent * 2.0 / cell) + 1
	var hs := PackedFloat32Array(); hs.resize(n * n)
	for j in n:
		for i in n:
			hs[j * n + i] = height(i * cell - extent, j * cell - extent) * relief
	var v := PackedVector3Array(); v.resize(n * n)
	var nor := PackedVector3Array(); nor.resize(n * n)
	var col := PackedColorArray(); col.resize(n * n)
	for j in n:
		for i in n:
			var k := j * n + i
			var x := i * cell - extent
			var z := j * cell - extent
			var l := hs[k - 1] if i > 0 else hs[k]
			var r := hs[k + 1] if i < n - 1 else hs[k]
			var u := hs[k - n] if j > 0 else hs[k]
			var d := hs[k + n] if j < n - 1 else hs[k]
			v[k] = Vector3(x, hs[k], z)
			nor[k] = Vector3(l - r, 2.0 * cell, u - d).normalized()
			var path := 1.0 - smoothstep(0.7, 1.9, path_distance(x, z)) if absf(x) < 30.0 and absf(z) < 42.0 else 0.0
			var hollow := clampf((l + r + u + d) * 0.25 - hs[k], 0.0, 0.25) * 1.6
			col[k] = Color(path, 1.0 - hollow, 0.0)
	var idx := PackedInt32Array(); idx.resize((n - 1) * (n - 1) * 6)
	var q := 0
	for j in n - 1:
		for i in n - 1:
			var k := j * n + i
			for o: int in [k, k + 1, k + n, k + 1, k + n + 1, k + n]:
				idx[q] = o; q += 1
	var arr := []; arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_NORMAL] = nor; arr[Mesh.ARRAY_COLOR] = col; arr[Mesh.ARRAY_INDEX] = idx
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	mesh.surface_set_material(0, material)
	if _built == null:
		_built = MeshInstance3D.new()
		_built.layers = 2   # not drawn in the water's mirror
		_built.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_built)
	_built.mesh = mesh
	if not Engine.is_editor_hint():
		var body := StaticBody3D.new()
		var shape := CollisionShape3D.new()
		shape.shape = mesh.create_trimesh_shape()
		body.add_child(shape)
		add_child(body)
