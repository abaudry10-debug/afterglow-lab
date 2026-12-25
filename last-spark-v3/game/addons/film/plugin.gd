@tool
extends EditorPlugin
## Films the Godot editor itself: changes real values in the open scene, waits for the window to be redrawn, saves the window.
##   FILM=sliders FILM_DATA=/folder/track.json FILM_OUT=/folder godot -e --fixed-fps 60 --resolution 2160x1920 res://scenes/main.tscn
## The four sliders of the node WavePreview get the values that the game had in a take (track.json, written by tools/director.gd),
## and the Inspector is photographed for each picture. Nothing is ever saved to the project.

var root: Node


func _enter_tree() -> void:
	if OS.get_environment("FILM") != "":
		_run.call_deferred()


func _run() -> void:
	var view := EditorInterface.get_editor_viewport_3d(0)
	view.disable_3d = true
	while EditorInterface.get_edited_scene_root() == null:
		await get_tree().process_frame
	for i in 60:
		await get_tree().process_frame
	root = EditorInterface.get_edited_scene_root()
	EditorInterface.set_main_screen_editor("Script")   # no 3D view: only the Inspector is needed
	print("FILM scene ready ", Time.get_ticks_msec())
	await _sliders()
	print("FILM OK")
	get_tree().quit()


func _sliders() -> void:
	var data: Array = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("FILM_DATA")))
	var wp: WavePreview = root.get_node("WavePreview")
	EditorInterface.get_selection().clear()
	EditorInterface.get_selection().add_node(wp)
	EditorInterface.edit_node(wp)
	for i in 40:
		await get_tree().process_frame
	var inspector := EditorInterface.get_inspector()
	var last := []
	for k in data.size():
		var w: Array = data[k].waves
		if w != last:
			wp.forest = w[0]; wp.water = w[1]; wp.stone = w[2]; wp.dawn = w[3]
			for i in 4:      # the Inspector reads the node again (docks/property_editor/auto_refresh_interval is set to 0.02 s in the copy used for filming)
				await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var im := EditorInterface.get_base_control().get_window().get_texture().get_image()
		var rects := []
		if last.is_empty():      # where each row is, for the edit
			for e: EditorProperty in inspector.find_children("*", "EditorProperty", true, false):
				if e.is_visible_in_tree() and str(e.get_edited_property()) in ["forest", "water", "stone", "dawn"]:
					var r := e.get_global_rect()
					rects.append([str(e.get_edited_property()), r.position.x - inspector.global_position.x, r.position.y - inspector.global_position.y, r.size.x, r.size.y])
			FileAccess.open(OS.get_environment("FILM_OUT") + "/rows.json", FileAccess.WRITE).store_string(JSON.stringify(rects))
		last = w
		var box := Rect2i(inspector.get_global_rect()).intersection(Rect2i(Vector2i.ZERO, im.get_size()))
		im.get_region(box).save_png("%s/%04d.png" % [OS.get_environment("FILM_OUT"), k])
		if k == 0:
			print("FILM inspector ", box)
