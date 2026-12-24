@tool
class_name EnergyLine
extends MeshInstance3D
## A glowing channel laid on the ground, from a source to the Heart.

@export var points: PackedVector2Array
@export var width := 0.9
@export_range(0.0, 1.0) var progress := 0.0:
	set(v):
		progress = v
		if material_override: material_override.set_shader_parameter("progress", v)
@export var color := Color(0.1, 0.9, 0.9)


func _ready() -> void:
	var curve := Curve2D.new()
	for i in points.size():
		var a := points[maxi(0, i - 1)]
		var b := points[mini(points.size() - 1, i + 1)]
		curve.add_point(points[i], (a - b) * 0.17, (b - a) * 0.17)
	var total := curve.get_baked_length()
	var n := int(total / 0.45)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in n + 1:
		var t := float(i) / n
		var p := curve.sample_baked(t * total)
		var q := curve.sample_baked(minf(total, t * total + 0.2)) - curve.sample_baked(maxf(0.0, t * total - 0.2))
		var side := Vector2(-q.y, q.x).normalized() * width * 0.5
		for s in 3:
			var e := p + side * (s - 1)
			st.set_uv(Vector2(s * 0.5, t))
			st.add_vertex(Vector3(e.x, maxf(0.07, Land.height(e.x, e.y) + 0.11), e.y))
	for i in n:
		for s in 2:
			var k := i * 3 + s
			for o: int in [k, k + 1, k + 3, k + 1, k + 4, k + 3]:
				st.add_index(o)
	mesh = st.commit()
	material_override = (load("res://materials/energy_line.tres") as ShaderMaterial).duplicate()
	material_override.set_shader_parameter("len", total)
	material_override.set_shader_parameter("color", color)
	progress = progress


## Sends the energy to the other end, in "time" seconds.
func run(time: float) -> Tween:
	var tw := create_tween()
	tw.tween_property(self, "progress", 1.0, time).from(0.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	return tw
