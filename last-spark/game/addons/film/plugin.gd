@tool
extends EditorPlugin
## Films the Godot editor itself: changes real values in the open scene, waits for the window to be redrawn, saves the window.
##   FILM=build FILM_OUT=/folder godot -e --fixed-fps 60 --resolution 1080x1920 res://scenes/main.tscn
## Nothing is ever saved to the project. FILM_STEP=10 draws one picture out of ten (preview).

const HIDDEN := ["Water", "Cliffs", "Ruins", "Trees", "Garden", "Crystals", "Sources", "Heart", "Robot", "EnergyLines", "Mist", "LifeLights"]
const FPS := 30.0
var root: Node
var cam: Camera3D
var step := 1
var _size := {}


func _enter_tree() -> void:
	if OS.get_environment("FILM") != "":
		_run.call_deferred()


func _run() -> void:
	if OS.get_environment("FILM_STEP") != "":
		step = int(OS.get_environment("FILM_STEP"))
	var view := EditorInterface.get_editor_viewport_3d(0)
	view.disable_3d = true       # the editor finishes loading before anything is drawn
	while EditorInterface.get_edited_scene_root() == null:
		await get_tree().process_frame
	for i in 60:
		await get_tree().process_frame
	root = EditorInterface.get_edited_scene_root()
	print("FILM scene ready ", Time.get_ticks_msec())
	EditorInterface.set_main_screen_editor("3D")
	for c in root.get_children():
		c.set_display_folded(true)
	cam = Camera3D.new()
	cam.far = 400.0
	EditorInterface.get_editor_viewport_3d(0).add_child(cam)
	cam.make_current()
	RenderingServer.global_shader_parameter_set(&"robot_pos", Vector3(0, -100, 0))
	view.disable_3d = false
	match OS.get_environment("FILM"):
		"build": await _valley()
		"shader": await _shader()
		"particles": await _particles()
		"script": await _script()
	print("FILM OK")
	get_tree().quit()


func _look(p: Vector3, at: Vector3, fov: float) -> void:
	cam.fov = fov
	cam.look_at_from_position(p, at)


func _shot(k: int) -> void:
	for i in 2:
		await RenderingServer.frame_post_draw
	EditorInterface.get_base_control().get_window().get_texture().get_image().save_jpg("%s/%04d.jpg" % [OS.get_environment("FILM_OUT"), k], 0.97)


func _ramp(t: float, a: float, b: float) -> float:
	return smoothstep(a, b, t)


func _pop(t: float, a: float) -> float:   # grows with a small bounce
	var u := clampf((t - a) / 0.45, 0.0, 1.0)
	return 0.001 if u <= 0.0 else 1.0 + 2.2 * pow(u - 1.0, 3.0) + 1.2 * pow(u - 1.0, 2.0)


func _select(n: Node) -> void:
	var s := EditorInterface.get_selection()
	if s.get_selected_nodes() != [n]:
		s.clear()
		s.add_node(n)
		EditorInterface.edit_node(n)


func _grow(group: Node, t: float, a: float, spread: float) -> void:
	var n := group.get_child_count()
	group.visible = t >= a
	for i in n:
		var c: Node3D = group.get_child(i)
		if not _size.has(c):
			_size[c] = c.scale
		c.scale = _size[c] * _pop(t, a + spread * i / n)


# ── the valley is assembled: every step is a node of the scene ──
func _valley() -> void:
	for id in HIDDEN:
		root.get_node(id).visible = false
	var land: Land = root.get_node("Land")
	var garden: Garden = root.get_node("Garden")
	garden.growth = 0.0
	var e: Environment = root.get_node("Atmosphere").environment.environment
	e.tonemap_exposure *= 1.9    # the sleeping world is very dark: brighter picture to see it being built
	var robot: Node3D = root.get_node("Robot")
	robot.position += Vector3(1.55, 0.0, -0.3)
	var last := -1.0
	for k in range(0, 156, step):
		var t := k / FPS
		var r := _ramp(t, 0.0, 0.9)
		if r != last:
			land.relief = r
			last = r
		_grow(root.get_node("Cliffs"), t, 0.75, 0.5)
		root.get_node("Water").visible = t >= 0.9
		root.get_node("Mist").visible = t >= 1.1
		_grow(root.get_node("Ruins"), t, 1.30, 0.75)
		_grow(root.get_node("Trees"), t, 2.25, 0.5)
		garden.visible = t >= 2.9
		garden.growth = _ramp(t, 2.85, 3.75)
		_grow(root.get_node("Crystals"), t, 3.3, 0.4)
		_grow(root.get_node("Sources"), t, 3.7, 0.2)
		_grow(root.get_node("Robot").get_parent().get_node("Heart/Core"), t, 4.0, 0.3)
		root.get_node("Heart").visible = t >= 3.95
		root.get_node("Robot").visible = t >= 4.45
		_select(root.get_node("Land" if t < 0.9 else "Water" if t < 1.05 else "Cliffs" if t < 1.3 else "Ruins" if t < 2.25 else "Trees" if t < 2.85 else "Garden" if t < 3.7 else "Sources" if t < 3.95 else "Heart" if t < 4.45 else "Robot"))
		var u := t / 5.2
		_look(Vector3(7.5, 15.5, 44.0).lerp(Vector3(1.6, 4.4, 35.2), smoothstep(0.0, 1.0, u)), Vector3(0, 1.0, -4.0).lerp(Vector3(0, 6.6, 0.0), smoothstep(0.0, 1.0, u)), 58.0)
		await _shot(k)


func _code(line: int, first: int) -> CodeEdit:
	for c: CodeEdit in EditorInterface.get_base_control().find_children("*", "CodeEdit", true, false):
		if c.is_visible_in_tree():
			c.set_caret_line(line)
			c.set_caret_column(0)
			c.set_line_as_first_visible(first)
			return c
	return null


func _hide_files() -> void:   # the button of the editor that folds the list of files
	for b: Button in EditorInterface.get_base_control().find_children("*", "Button", true, false):
		if b.is_visible_in_tree() and b.shortcut and b.shortcut.resource_name.containsn("files panel"):
			b.pressed.emit()


func _find(text: String, what: String) -> int:
	return text.substr(0, text.find(what)).count("\n")


# ── one shader value moves, the plants answer ──
func _shader() -> void:
	EditorInterface.distraction_free_mode = true
	var sh: ShaderInclude = load("res://shaders/life.gdshaderinc")
	EditorInterface.edit_resource(sh)
	var line := _find(sh.code, "return wave.z <= 0.0 ? 0.0 : 1.0")
	var wp: WavePreview = root.get_node("WavePreview")
	for i in 20:
		await get_tree().process_frame
	_hide_files()
	for i in 5:
		await get_tree().process_frame
	for k in range(0, 78, step):
		var t := k / FPS
		wp.bloom = 40.0 * pow(clampf((t - 0.15) / 1.9, 0.0, 1.0), 1.5)
		_code(line, line - 2)
		_look(Vector3(2.8, 2.6, 21.4).lerp(Vector3(1.6, 3.2, 20.2), t / 2.6), Vector3(-0.4, 4.4, 4.0), 60.0)
		await _shot(k)


# ── the burst of the crystal, with its real parameters ──
func _particles() -> void:
	var src: Node3D = root.get_node("Sources/SourceBloom")
	root.set_editable_instance(src, true)
	src.set_display_folded(false)
	root.get_node("Sources").set_display_folded(false)
	for id in ["Shock", "Bolt"]:
		src.get_node(id).visible = false
	src.get_node("Floating").position.y = 2.0
	var burst: GPUParticles3D = src.get_node("Burst")
	_select(burst)
	for i in 20:
		await get_tree().process_frame
	var wp: WavePreview = root.get_node("WavePreview")
	for k in range(0, 78, 1):
		var t := k / FPS
		if k == 6:
			burst.restart()
			burst.emitting = true
		var on := 1.0 if t >= 0.2 else 0.0
		for m in src.get_node("Floating").get_children():
			m.set_instance_shader_parameter("charge", on)
			m.rotation.y += 0.14 * exp(-t * 0.8) * on
		src.get_node("Light").light_energy = on * (3.0 + 5.0 * exp(-(t - 0.2) * 3.0))
		wp.bloom = maxf(0.0, (t - 0.2) * 9.0)
		_look(Vector3(1.9, 1.9, 17.8).lerp(Vector3(1.5, 2.3, 18.2), t / 2.6), Vector3(0.1, 2.9, 13.0), 62.0)
		if k % step == 0:
			await _shot(k)
		else:
			for i in 2:
				await RenderingServer.frame_post_draw


# ── the script that the robot runs when E is pressed ──
func _script() -> void:
	EditorInterface.distraction_free_mode = true
	var sc: Script = load("res://scripts/robot.gd")
	EditorInterface.edit_script(sc, 1, 0, true)
	EditorInterface.set_main_screen_editor("Script")
	for i in 30:
		await get_tree().process_frame
	_hide_files()
	var first := _find(sc.source_code, "func _give(")
	var lines := []
	for w in ["	busy = true\n	var to", "turn.tween_method", "create_tween().tween_property(self, \"_reach\", 1.0", "Sound.play(\"charge\"", "gave_spark.emit", "source.receive", "	_joy = 1.0"]:
		lines.append(_find(sc.source_code, w))
	for k in lines.size():
		_code(lines[k], first - 1)
		await _shot(k)
