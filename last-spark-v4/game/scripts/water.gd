@tool
class_name Water
extends MeshInstance3D
## The lagoon. A second camera, mirrored under the surface, draws what the water reflects.

@export_range(0.2, 1.0) var mirror_scale := 0.5
var _view: SubViewport
var _cam: Camera3D
var _rings: Array[Vector4] = []
var _next := 0


func _ready() -> void:
	_rings.resize(8)
	_view = SubViewport.new()
	_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_view.positional_shadow_atlas_size = 0
	_view.msaa_3d = Viewport.MSAA_DISABLED
	add_child(_view)
	_cam = Camera3D.new()
	_cam.cull_mask = 1 | 4   # the world and the robot
	_view.add_child(_cam)
	material_override.set_shader_parameter("reflection", _view.get_texture())


## A ring on the water where a foot landed.
func step_at(p: Vector3, strength := 1.0) -> void:
	_rings[_next] = Vector4(p.x, p.z, 0.0, strength)
	_next = (_next + 1) % 8


func _process(delta: float) -> void:
	for i in 8:
		_rings[i].z += delta
		if _rings[i].z > 3.0:
			_rings[i].w = 0.0
	material_override.set_shader_parameter("rings", _rings)
	var main: Camera3D = null
	if Engine.is_editor_hint():
		main = Engine.get_singleton(&"EditorInterface").get_editor_viewport_3d(0).get_camera_3d()
	else:
		main = get_viewport().get_camera_3d()
	if main == null:
		return
	var size := Vector2i(main.get_viewport().get_visible_rect().size * mirror_scale)
	if _view.size != size and size.x > 8 and size.y > 8:
		_view.size = size
	var t := main.global_transform
	var y := global_position.y
	# mirrored camera, turned upside down so that its axes stay right-handed; the shader flips the picture back
	var m := func(v: Vector3) -> Vector3: return Vector3(v.x, -v.y, v.z)
	_cam.global_transform = Transform3D(Basis(m.call(t.basis.x), -m.call(t.basis.y), m.call(t.basis.z)), Vector3(t.origin.x, 2.0 * y - t.origin.y, t.origin.z))
	_cam.fov = main.fov
	_cam.near = main.near
	_cam.far = main.far
	_cam.keep_aspect = main.keep_aspect
