extends Node
## Filming assistant. Asleep in the normal game; wakes up with a command-line option.
##   godot res://scenes/main.tscn -- --stills=file.json          still pictures of chosen states
##   godot --fixed-fps 30 --resolution 1080x1920 res://scenes/main.tscn -- --take=hook --out=/folder    films a take of tools/takes.gd
##     … --pass=wire   the same take in Godot's own wireframe view      --pass=mask   where the edge of each wave is on screen
##     … --track=file.json   radius of the waves and position on screen of the points listed in the take, for every picture
##     … --from=30 --to=60   only these pictures      --lines=N   only the first N "lines" of the take are active in the water shader
##   godot --headless --fixed-fps 60 res://scenes/main.tscn -- --take=playthrough          tests the whole level

var filming := false
var frame := 0
var _args := {}
var _take := {}
var _time := 0.0
var _next := 0
var _event := 0
var _goal := Vector3.INF     ## x, z, stop distance
var _held := {}
var _cam: Camera3D
var _main: Node
var _robot: Robot
var _rig: CameraRig
var _busy := false
var _pass := ""
var _track := []


func _enter_tree() -> void:
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		_args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	filming = _args.has("stills") or _args.has("take")
	_pass = _args.get("pass", "")
	if _pass == "wire":
		RenderingServer.set_debug_generate_wireframes(true)
	process_priority = -100
	process_physics_priority = -100


func _ready() -> void:
	set_process(false)
	set_physics_process(false)
	if _args.has("stills"):
		_stills.call_deferred()
	elif _args.has("take"):
		_begin.call_deferred()


func _set_state(lit: Array, main: Node) -> void:
	for c in 4:
		World.lit[c] = lit[c] > 0.0
		Waves.set_radius(c, lit[c])
	var h: Heart = main.get_node("Heart")
	h.ignition = 1.0 if lit[3] > 0 else 0.0
	h.open = h.ignition
	h.sparks = 0
	for c in 3:
		h.charge[c] = 0.0
	for c in 3:
		if lit[c] > 45:
			h.charge[h.sparks] = 1.0
			h.sparks += 1
		var src: SparkSource = main.get_node("Sources").get_child(c)
		src.lit = lit[c] > 0
		src.wake = 1.0 if src.lit else 0.0
		src.light.light_energy = 2.4 * src.wake
		src.rise.emitting = src.lit
		src.rise.preprocess = 4.0 if src.lit else 0.0
		src.line.progress = clampf((lit[c] - 4.0) / 40.0, 0.0, 1.0)


# ── takes ──
func _begin() -> void:
	seed(7)
	_take = Takes.ALL[_args.take]
	_main = get_tree().current_scene
	_robot = _main.get_node("Robot")
	_rig = _main.get_node("CameraRig")
	_set_state(_take.lit, _main)
	var s: Array = _take.start
	_robot.global_position = Vector3(s[0], maxf(Land.height(s[0], s[1]), s[3] if s.size() > 3 else -9.0) + 0.12, s[1])
	_robot.facing = s[2]
	_rig.yaw = _take.yaw
	_rig.pitch = _take.pitch
	_rig.distance = _take.get("distance", _rig.distance)
	_rig.global_position = _robot.global_position + Vector3.UP * _rig.eye_height
	if _take.has("cam"):
		_cam = Camera3D.new()
		_cam.far = 400.0
		_main.add_child(_cam)
		_cam.make_current()
	if _take.has("lines"):   # --lines=N: only the first N lines are active, the others are comments
		_mute(_main, _take.lines.slice(int(_args.get("lines", "99"))))
	if _take.has("setup"):
		for p in _take.setup:
			_main.get_node(p[0]).set(p[1], p[2])
	get_viewport().disable_3d = _take.skip > 0.0
	for c in 4:
		World._speed[c] = _take.get("speed", [0, 0, 0, 0])[c]
	_prepare_pass()
	World.source_lit.connect(func(c: int) -> void: print("%6.2f s  source %d awake" % [_time, c]))
	World.energy_arrived.connect(func(c: int) -> void: print("%6.2f s  energy %d at the Heart" % [_time, c]))
	World.finished.connect(func() -> void: print("%6.2f s  THE HEART IS AWAKE" % _time))
	set_process(true)
	set_physics_process(true)
	print("TAKE ", _args.take, " skip ", int(_take.skip * 30.0))


func _prepare_pass() -> void:
	if _pass == "":
		return
	var atm: Atmosphere = _main.get_node("Atmosphere")
	atm.set_process(false)
	var e := atm.environment.environment
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color.BLACK
	e.fog_enabled = false
	e.glow_enabled = false
	e.ssao_enabled = false
	e.adjustment_enabled = false
	e.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	atm.moon.shadow_enabled = false
	_main.get_node("Water")._view.render_target_update_mode = SubViewport.UPDATE_DISABLED
	for id in ["Mist", "Spores"]:
		_main.get_node(id).visible = false
	for p in _main.find_children("*", "GPUParticles3D", true, false):
		p.visible = false
	if _pass == "wire":
		get_viewport().debug_draw = Viewport.DEBUG_DRAW_WIREFRAME
	else:
		get_viewport().msaa_3d = Viewport.MSAA_DISABLED
		get_viewport().debug_draw = Viewport.DEBUG_DRAW_UNSHADED
		var q := MeshInstance3D.new()
		q.mesh = QuadMesh.new()
		q.material_override = ShaderMaterial.new()
		q.material_override.shader = load("res://shaders/wave_mask.gdshader")
		q.material_override.render_priority = 127
		q.extra_cull_margin = 16384.0
		q.sorting_offset = 1000.0
		_main.add_child(q)


func _action(a: String, on: bool) -> void:
	if _held.get(a, false) == on:
		return
	_held[a] = on
	for e in InputMap.action_get_events(a):   # the real key bound to the action
		if e is InputEventKey:
			var k := InputEventKey.new()
			k.physical_keycode = e.physical_keycode
			k.pressed = on
			Input.parse_input_event(k)
			return


func _physics_process(delta: float) -> void:
	_time += delta
	while _next < _take.keys.size() and _take.keys[_next][0] <= _time and not (_take.get("chain", false) and (_goal != Vector3.INF or _robot.busy)):
		var k: Array = _take.keys[_next]
		_next += 1
		match k[1]:
			"tap":
				_action(k[2], true)
				get_tree().create_timer(0.1).timeout.connect(_action.bind(k[2], false))
			"down": _action(k[2], true)
			"up": _action(k[2], false)
			"goto": _goal = Vector3(k[2], k[3], k[4])
			"look": create_tween().tween_method(func(_v: float) -> void: _mouse(Vector2(k[2], k[3]) / (k[4] * 60.0)), 0.0, 1.0, k[4]).set_ease(Tween.EASE_IN_OUT)
			"print": print("%6.2f s  robot at %s" % [_time, _robot.global_position])
	var ev: Array = _take.get("events", [])
	while _event < ev.size() and ev[_event][0] <= _time:
		var n: Node = World if ev[_event][1] == "World" else _main.get_node(ev[_event][1])
		if n.has_method(ev[_event][2]): n.call(ev[_event][2], ev[_event][3])
		else: n.set(ev[_event][2], ev[_event][3])
		_event += 1
	if _goal != Vector3.INF:
		var to := Vector2(_goal.x - _robot.global_position.x, _goal.y - _robot.global_position.z)
		if to.length() < _goal.z:
			print("%6.2f s  reached %.1f, %.1f" % [_time, _goal.x, _goal.y])
			_goal = Vector3.INF
			_action("move_forward", false)
		else:
			_action("move_forward", true)
			var err := angle_difference(_rig.yaw, atan2(-to.x, -to.y))
			_mouse(Vector2(-clampf(err, -3.2 * delta, 3.2 * delta) / _rig.sensitivity, 0.0))
	if _args.has("log") and Engine.get_physics_frames() % 120 == 0:
		print("%6.2f s  robot %s  floor %s  goal %s  keys %s" % [_time, _robot.global_position, _robot.is_on_floor(), _goal, Input.get_vector("move_left", "move_right", "move_forward", "move_back")])
	if _time > _take.length + _take.skip:
		if _args.has("track"):
			FileAccess.open(_args.track, FileAccess.WRITE).store_string(JSON.stringify(_track))
		get_tree().quit()


func _mouse(rel: Vector2) -> void:
	var m := InputEventMouseMotion.new()
	m.relative = rel
	m.screen_relative = rel
	Input.parse_input_event(m)


func _process(_delta: float) -> void:
	var clip: float = _time - _take.skip
	var step := int(_args.get("step", "1"))          # previews: draw one picture out of N
	var wanted := clip >= -0.12 if step == 1 else clip >= -0.001 and roundi(clip * 30.0) % step == 0
	if _args.has("from"):     # only a part of the take: --from=picture --to=picture
		wanted = clip >= (int(_args.from) - 1.1) / 30.0 and clip <= (int(_args.to) + 0.1) / 30.0 and (step == 1 or roundi(clip * 30.0) % step == 0)
		if clip > (int(_args.to) + 2) / 30.0:
			_take = _take.duplicate()
			_take.length = 0.0
	get_viewport().disable_3d = not wanted
	if _pass == "":   # the mirror of the lagoon is a second view: no need to draw it between two pictures
		(_main.get_node("Water") as Water)._view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if wanted else SubViewport.UPDATE_DISABLED
	if _args.has("out") and wanted:
		_shoot()
	if _cam:
		var v := _sample(_take.cam, _time - _take.skip)
		var shake: Vector3 = _rig.camera.rotation
		_cam.fov = v[6]
		_cam.look_at_from_position(Vector3(v[0], v[1], v[2]), Vector3(v[3], v[4], v[5]))
		_cam.rotate_object_local(Vector3.RIGHT, shake.x)
		_cam.rotate_object_local(Vector3.UP, shake.y)
	for d: Array in _take.get("tune", []):
		load(d[0]).set(d[1], _tuned(d, _time - _take.skip))
	if _take.has("drive"):   # values of the scene animated for the camera: [node, property, [t, v]…]
		for d in _take.drive:
			_main.get_node(d[0]).set(d[1], _sample(d[2], _time - _take.skip)[0])


## Saves the picture that has just been drawn; the game clock moves by exactly 1/30 s per picture.
func _shoot() -> void:
	var t: float = _time - _take.skip
	await RenderingServer.frame_post_draw
	if _args.has("from"):
		frame = roundi(t * 30.0)
	if t >= -0.001 and t < _take.length and frame >= int(_args.get("from", "0")):
		get_viewport().get_texture().get_image().save_jpg("%s/%04d.jpg" % [_args.out, frame], 0.97)
		if _args.has("track"):
			var cam := get_viewport().get_camera_3d()
			var size := get_viewport().get_visible_rect().size
			var o := {"t": snappedf(t, 0.0001), "waves": Waves.radius.duplicate(), "charge": _main.get_node("Heart").charge.duplicate(), "fov": cam.fov}
			var x := cam.global_transform     # enough to place anything of the edit in the world
			o["cam"] = [x.origin.x, x.origin.y, x.origin.z, x.basis.x.x, x.basis.x.y, x.basis.x.z, x.basis.y.x, x.basis.y.y, x.basis.y.z, x.basis.z.x, x.basis.z.y, x.basis.z.z]
			var at_robot := cam.unproject_position(_robot.global_position + Vector3.UP * 0.6) / size
			o["robot"] = [snappedf(at_robot.x, 0.0001), snappedf(at_robot.y, 0.0001)]
			for d: Array in _take.get("tune", []):
				var v: Variant = _tuned(d, t)
				o[d[0] + "|" + d[1]] = [v.r, v.g, v.b] if v is Color else v
			for id: String in _take.get("track", {}):
				var d: Array = _take.track[id]     # [node or "", x, y, z]
				var at: Vector3 = Vector3(d[1], d[2], d[3]) + (_main.get_node(d[0]).global_position if d[0] != "" else Vector3.ZERO)
				var s: Vector2 = cam.unproject_position(at) / size
				o[id] = [snappedf(s.x, 0.0001), snappedf(s.y, 0.0001), 0 if cam.is_position_behind(at) else 1]
			_track.append(o)
		frame += 1


## Value of a material setting at this instant: straight lines between the keys; three numbers are a color.
func _tuned(d: Array, t: float) -> Variant:
	var k := 2
	while k < d.size() - 1 and d[k + 1][0] <= t: k += 1
	var a: Array = d[k]
	var b: Array = d[mini(k + 1, d.size() - 1)]
	var u := clampf((t - a[0]) / maxf(b[0] - a[0], 0.001), 0.0, 1.0)
	return Color(a[1], a[2], a[3]).lerp(Color(b[1], b[2], b[3]), u) if a.size() == 4 else lerpf(a[1], b[1], u)


## Smooth curve through the keys (Catmull-Rom with real times), flat at both ends.
func _sample(k: Array, t: float) -> Array:
	if t <= k[0][0]: return k[0].slice(1)
	if t >= k[-1][0]: return k[-1].slice(1)
	var i := 0
	while k[i + 1][0] < t: i += 1
	var a: Array = k[i]; var b: Array = k[i + 1]
	var h: float = b[0] - a[0]
	var u: float = (t - a[0]) / h
	var out := []
	for j in range(1, a.size()):
		var m0: float = 0.0 if i == 0 else (b[j] - k[i - 1][j]) / (b[0] - k[i - 1][0])
		var m1: float = 0.0 if i + 2 >= k.size() else (k[i + 2][j] - a[j]) / (k[i + 2][0] - a[0])
		out.append((2*u*u*u - 3*u*u + 1) * a[j] + (u*u*u - 2*u*u + u) * h * m0 + (3*u*u - 2*u*u*u) * b[j] + (u*u*u - u*u) * h * m1)
	return out


## The water without some lines of its shader: same file, those lines turned into comments, compiled again by Godot.
func _mute(main: Node, lines: Array) -> void:
	var mat: ShaderMaterial = main.get_node("Water").material_override
	var key := "|".join(lines)
	if mat.get_meta("muted", "") == key:
		return
	mat.set_meta("muted", key)
	var code: String = load("res://shaders/water.gdshader").code
	for l: String in lines:
		assert(code.count("\t" + l) == 1)
		code = code.replace("\t" + l, "\t// " + l)
	var sh := Shader.new()
	sh.code = code.replace('#include "', '#include "res://shaders/')
	mat.shader = sh


# ── stills ──
func _stills() -> void:
	var list: Array = JSON.parse_string(FileAccess.get_file_as_string(_args.stills))
	await get_tree().process_frame
	await get_tree().process_frame
	var main := get_tree().current_scene
	var cam := Camera3D.new()
	main.add_child(cam)
	cam.far = 400.0
	cam.make_current()
	for s in list:
		_set_state(s.waves, main)
		if s.has("robot"):
			var r: Robot = main.get_node("Robot")
			r.global_position = Vector3(s.robot[0], Land.height(s.robot[0], s.robot[1]) + 0.1, s.robot[1])
			r.facing = s.robot[2]
			if s.has("hold"): r.hold = s.hold
		for p in s.get("set", []):   # [node, property, value]
			main.get_node(p[0]).set_indexed(p[1], p[2])
		_mute(main, s.get("mute", []))
		cam.fov = s.get("fov", 58.0)
		cam.look_at_from_position(Vector3(s.cam[0], s.cam[1], s.cam[2]), Vector3(s.look[0], s.look[1], s.look[2]))
		var t0 := Time.get_ticks_msec()
		for i in int(s.get("settle", 4)):
			await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_jpg(s.out, 0.93)
		print("STILL ", s.out, " ", (Time.get_ticks_msec() - t0) / float(s.get("settle", 4)), " ms/frame")
	get_tree().quit()
