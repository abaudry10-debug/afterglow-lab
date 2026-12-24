@tool
class_name Garden
extends Node3D
## Grows every ScatterLayer with a fixed seed: same garden every time, no pattern.

@export var layers: Array[ScatterLayer] = []
@export_range(0.0, 1.0) var growth := 1.0:          ## share of the garden that is planted
	set(v): growth = v; _apply_growth()
@export var clearings: Array[Vector3] = []          ## x, z, radius: nothing grows here

const CELL := 21.0
var _sets: Array = []


func _ready() -> void:
	for l in layers:
		if Engine.is_editor_hint() and not l.changed.is_connected(rebuild):
			l.changed.connect(rebuild, CONNECT_DEFERRED)
	rebuild()


func rebuild() -> void:
	for s in _sets:
		s[0].queue_free()
	_sets.clear()
	for l in layers:
		_grow(l)
	_apply_growth()


func _grow(l: ScatterLayer) -> void:
	if l == null or l.meshes.is_empty() or l.density <= 0.0:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = 1000 + l.salt * 77
	var step := 10.0 / sqrt(l.density)
	var reach := l.border.y
	var cells := {}
	var n := int(reach * 2.0 / step)
	for j in n:
		for i in n:
			var x := (i + rng.randf()) * step - reach
			var z := (j + rng.randf()) * step - reach
			var pick := rng.randi() % l.meshes.size()
			var yaw := rng.randf() * TAU
			var roll := rng.randf()
			var lean := Vector2(rng.randfn(), rng.randfn()) * l.tilt
			var luck := rng.randf()
			var d := Vector2(x, z).length()
			if d > reach or d < l.border.x:
				continue
			var patch := Land.noise(x / l.clump_size + l.salt * 13.7, z / l.clump_size - l.salt * 5.1) * 0.9 + 0.5
			var chance := smoothstep(l.clump - 0.18, l.clump + 0.18, patch)
			if luck > chance:
				continue
			var y := Land.height(x, z)
			if y < l.height.x or y > l.height.y or Land.path_distance(x, z) < l.path_gap or _in_clearing(x, z):
				continue
			var normal := Land.normal(x, z)
			if normal.y < l.flatness:
				continue
			# big in the middle of a patch, small at its edge
			var s := lerpf(l.size.x, l.size.y, clampf(roll * 0.6 + chance * 0.4, 0.0, 1.0))
			var b := Basis(Vector3.UP, yaw).rotated(Vector3.RIGHT, lean.x).rotated(Vector3.BACK, lean.y)
			var key := Vector3i(floori(x / CELL), floori(z / CELL), pick)
			if not cells.has(key):
				cells[key] = []
			cells[key].append(Transform3D(b.scaled(Vector3.ONE * s), Vector3(x, 0.02 if l.on_water else y - l.sink * s, z)))
	for key: Vector3i in cells:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = l.meshes[key.z]
		mm.instance_count = cells[key].size()
		for k in mm.instance_count:
			mm.set_instance_transform(k, cells[key][k])
		var node := MultiMeshInstance3D.new()
		node.multimesh = mm
		node.layers = 1 if l.reflected else 2
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if l.shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if l.see_from > 0.0:
			node.visibility_range_end = l.see_from
		add_child(node)
		_sets.append([node, mm.instance_count])


func _in_clearing(x: float, z: float) -> bool:
	for c in clearings:
		if Vector2(x - c.x, z - c.y).length() < c.z:
			return true
	return false


func _apply_growth() -> void:
	for s in _sets:
		s[0].multimesh.visible_instance_count = -1 if growth >= 1.0 else int(s[1] * growth)


func count() -> int:
	var t := 0
	for s in _sets:
		t += s[1]
	return t
