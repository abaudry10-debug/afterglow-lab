@tool
extends EditorPlugin
## Photographs the Godot editor itself, picture by picture: real window, real scene, real values.
##   FILM=/folder/spec.json FILM_OUT=/folder godot -e --fixed-fps 60 --resolution 1080x1920 res://scenes/main.tscn
## spec.json (written by video/editor.py):
##   screen: "3D" or "Script"      edit: "node:WavePreview" or "res://materials/water.tres"      code: script or shader to open
##   filter: text typed in the search field of the Inspector
##   robot: [x, y, z, angle]       hide: nodes that are not shown                                  props: properties whose place is written down
##   frames: [{waves: [forest, water, stone, dawn], cam: [position, x, y, z axes], fov, set: {"node:Heart/open": 1.0}, line: "text of a line", mute: [beginning of the lines turned into comments]}, …]
## For every picture: the whole window (jpg). Once: rects.json, where each property, code line and the 3D view are in the window.
## Nothing is ever saved to the project (video/editor.sh works on a copy).

var root: Node
var spec := {}
var cam: Camera3D
var out := ""
var _muted := []       ## lines of code currently turned into comments


func _enter_tree() -> void:
	if OS.get_environment("FILM") != "":
		_run.call_deferred()


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _run() -> void:
	spec = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("FILM")))
	out = OS.get_environment("FILM_OUT")
	var view := EditorInterface.get_editor_viewport_3d(0)
	view.disable_3d = true                    # the editor finishes loading before anything is drawn
	while EditorInterface.get_edited_scene_root() == null:
		await get_tree().process_frame
	await _frames(60)
	root = EditorInterface.get_edited_scene_root()
	print("FILM scene ready ", Time.get_ticks_msec())
	RenderingServer.global_shader_parameter_set(&"robot_pos", Vector3(0, -100, 0))
	RenderingServer.global_shader_parameter_set(&"spark_reach", 0.0)
	for id: String in spec.get("hide", []):
		root.get_node(id).visible = false
	if spec.has("robot"):
		var r: Node3D = root.get_node("Robot")
		r.position = Vector3(spec.robot[0], spec.robot[1], spec.robot[2])
		r.get_node("Rig").rotation.y = spec.robot[3]
	EditorInterface.set_main_screen_editor(spec.get("screen", "3D"))
	var on3d: bool = spec.get("screen", "3D") == "3D"
	if on3d:
		cam = Camera3D.new()
		cam.far = 400.0
		view.add_child(cam)
		cam.make_current()
	var e := str(spec.get("edit", ""))
	if e.begins_with("node:"):
		var n := root.get_node(e.trim_prefix("node:"))
		EditorInterface.get_selection().clear()
		EditorInterface.get_selection().add_node(n)
		EditorInterface.edit_node(n)
	elif e != "":
		EditorInterface.edit_resource(load(e))
	await _frames(20)
	if spec.has("filter"):   # typed in the search field of the Inspector
		for l: LineEdit in EditorInterface.get_base_control().find_children("*", "LineEdit", true, false):
			if l.placeholder_text.containsn("filter properties") and l.is_visible_in_tree():
				l.text = spec.filter
				l.text_changed.emit(spec.filter)
				break                             # the Inspector has just been rebuilt: the rest of this list no longer exists
		await _frames(20)
	if spec.has("code"):
		var res: Resource = load(spec.code)
		if res is Script:
			EditorInterface.edit_script(res, 1, 0, false)
			EditorInterface.set_main_screen_editor("Script")
		else:
			EditorInterface.edit_resource(res)
		await _frames(20)
		_hide_files()
	await _frames(20)
	for t: Tree in EditorInterface.get_base_control().find_children("*", "Tree", true, false):   # fold the branches of the scene tree
		if t.get_parent().get_class() == "SceneTreeEditor" and t.is_visible_in_tree():
			for it in t.get_root().get_children(): it.collapsed = true
			t.scroll_to_item(t.get_root())
	view.disable_3d = not on3d
	if spec.has("wire"): view.debug_draw = Viewport.DEBUG_DRAW_WIREFRAME
	for k in spec.frames.size():
		await _picture(k, spec.frames[k])
		if k == 0: _write_rects()
	print("FILM OK ", spec.frames.size())
	get_tree().quit()


func _picture(k: int, f: Dictionary) -> void:
	if f.has("waves"):
		var wp: WavePreview = root.get_node("WavePreview")
		var w: Array = f.waves
		if wp.forest != w[0]: wp.forest = w[0]
		if wp.water != w[1]: wp.water = w[1]
		if wp.stone != w[2]: wp.stone = w[2]
		if wp.dawn != w[3]: wp.dawn = w[3]
	for id: String in f.get("set", {}):
		var what := id.get_slice("|", 0)
		var o: Object = root.get_node(what.trim_prefix("node:")) if what.begins_with("node:") else load(what)
		var v: Variant = f.set[id]
		if v is Array: v = Color(v[0], v[1], v[2])
		o.set(id.get_slice("|", 1), v)
	if f.has("mute"):
		_mute(f.mute)
	if f.has("line"):
		_goto(f.line, f.get("first", ""))
	if cam and f.has("cam"):
		var c: Array = f.cam
		cam.global_transform = Transform3D(Basis(Vector3(c[3], c[4], c[5]), Vector3(c[6], c[7], c[8]), Vector3(c[9], c[10], c[11])), Vector3(c[0], c[1], c[2]))
		cam.fov = f.fov
	var view := EditorInterface.get_editor_viewport_3d(0)
	view.disable_3d = true
	await _frames(3)                          # the Inspector reads the values again: no need to draw the world meanwhile
	view.disable_3d = cam == null
	for i in (2 if cam else 1):
		await RenderingServer.frame_post_draw
	if k == 0: print("FILM window ", EditorInterface.get_base_control().get_window().size)
	EditorInterface.get_base_control().get_window().get_texture().get_image().save_jpg("%s/%04d.jpg" % [out, k], 0.97)


func _code() -> CodeEdit:
	for c: CodeEdit in EditorInterface.get_base_control().find_children("*", "CodeEdit", true, false):
		if c.is_visible_in_tree():
			return c
	return null


func _goto(line: String, first: String) -> void:
	var c := _code()
	if c == null: return
	var n := c.text.substr(0, c.text.find(line)).count("\n")
	c.set_caret_line(n)
	c.set_caret_column(0)
	if first != "":
		c.set_line_as_first_visible(c.text.substr(0, c.text.find(first)).count("\n"))


## Really edits the text in the editor: these lines become comments, the others become code again.
func _mute(lines: Array) -> void:
	var c := _code()
	for i in c.get_line_count():
		var l := c.get_line(i)
		for m: String in lines:
			if l.begins_with("\t" + m): c.set_line(i, l.replace("\t" + m, "\t// " + m))
		if l.begins_with("\t// ") and l in _muted and not lines.any(func(m: String) -> bool: return l.begins_with("\t// " + m)):
			c.set_line(i, l.replace("\t// ", "\t"))
	_muted = lines.map(func(m: String) -> String: return c.get_line(c.text.substr(0, c.text.find("\t// " + m)).count("\n")))


func _hide_files() -> void:   # the button of the editor that folds the list of files
	for b: Button in EditorInterface.get_base_control().find_children("*", "Button", true, false):
		var id := b.tooltip_text + (" " + b.shortcut.resource_name if b.shortcut else "")
		if b.is_visible_in_tree() and (id.containsn("files panel") or id.containsn("scripts panel")):
			b.pressed.emit()
			print("FILM files panel: ", id)
			return


func _write_rects() -> void:
	var R := {}
	var put := func(id: String, r: Rect2) -> void: R[id] = [r.position.x, r.position.y, r.size.x, r.size.y]
	var insp := EditorInterface.get_inspector()
	put.call("inspector", insp.get_global_rect())
	for p: EditorProperty in insp.find_children("*", "EditorProperty", true, false):
		if p.is_visible_in_tree():
			put.call("prop:" + str(p.get_edited_property()), p.get_global_rect())
	var v: Control = EditorInterface.get_editor_viewport_3d(0).get_parent()
	if v.is_visible_in_tree():
		put.call("view", v.get_global_rect())
	var c := _code()
	if c:
		put.call("code", c.get_global_rect())
		var g := c.get_global_rect()
		for i in range(c.get_first_visible_line(), mini(c.get_line_count(), c.get_first_visible_line() + 40)):
			var q := c.get_rect_at_line_column(i, 0)
			if q.position.y >= 0: put.call("line:" + c.get_line(i), Rect2(g.position + Vector2(q.position), Vector2(g.size.x, q.size.y)))
	FileAccess.open(out + "/rects.json", FileAccess.WRITE).store_string(JSON.stringify(R))
