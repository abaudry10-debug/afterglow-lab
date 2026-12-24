extends Node
## Filming assistant. Asleep in the normal game; wakes up with a command-line option.
##   godot res://scenes/main.tscn -- --stills=file.json          still pictures of chosen states
##   godot --fixed-fps 30 --resolution 1080x1920 res://scenes/main.tscn -- --take=hook --out=/folder    films a take of tools/takes.gd
##   godot --headless --fixed-fps 60 res://scenes/main.tscn -- --take=playthrough          tests the whole level

var filming := false
var frame := 0
var _args := {}
var _take := {}
var _time := 0.0
var _next := 0
var _goal := Vector3.INF     ## x, z, stop distance
var _held := {}
var _cam: Camera3D
var _main: Node
var _robot: Robot
var _rig: CameraRig
var _busy := false


func _enter_tree() -> void:
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		_args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	filming = _args.has("stills") or _args.has("take")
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
	h._arrived = 0
	for c in 3:
		h.charge[c] = 0.0
	for c in 3:
		if lit[c] > 45:
			h.charge[h._arrived] = 1.0
			h._arrived += 1
		var src: SparkSource = main.get_node("Sources").get_child(c)
		src.lit = lit[c] > 0
		src.wake = 1.0 if src.lit else 0.0
		src.light.light_energy = 3.6 * src.wake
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
	if _take.has("setup"):
		for p in _take.setup:
			_main.get_node(p[0]).set(p[1], p[2])
	get_viewport().disable_3d = _take.skip > 0.0
	World.source_lit.connect(func(c: int) -> void: print("%6.2f s  source %d awake" % [_time, c]))
	World.energy_arrived.connect(func(c: int) -> void: print("%6.2f s  energy %d at the Heart" % [_time, c]))
	World.finished.connect(func() -> void: print("%6.2f s  THE HEART IS AWAKE" % _time))
	set_process(true)
	set_physics_process(true)
	print("TAKE ", _args.take, " skip ", int(_take.skip * 30.0))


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
	get_viewport().disable_3d = not wanted
	if _args.has("out") and wanted:
		_shoot()
	if _cam:
		var v := _sample(_take.cam, _time - _take.skip)
		var shake: Vector3 = _rig.camera.rotation
		_cam.fov = v[6]
		_cam.look_at_from_position(Vector3(v[0], v[1], v[2]), Vector3(v[3], v[4], v[5]))
		_cam.rotate_object_local(Vector3.RIGHT, shake.x)
		_cam.rotate_object_local(Vector3.UP, shake.y)
	if _take.has("drive"):   # values of the scene animated for the camera: [node, property, [t, v]…]
		for d in _take.drive:
			_main.get_node(d[0]).set(d[1], _sample(d[2], _time - _take.skip)[0])


## Saves the picture that has just been drawn; the game clock moves by exactly 1/30 s per picture.
func _shoot() -> void:
	var t: float = _time - _take.skip
	await RenderingServer.frame_post_draw
	if t >= -0.001 and t < _take.length:
		get_viewport().get_texture().get_image().save_jpg("%s/%04d.jpg" % [_args.out, frame], 0.97)
		frame += 1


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
		for p in s.get("set", []):   # [node, property, value]
			main.get_node(p[0]).set_indexed(p[1], p[2])
		cam.fov = s.get("fov", 58.0)
		cam.look_at_from_position(Vector3(s.cam[0], s.cam[1], s.cam[2]), Vector3(s.look[0], s.look[1], s.look[2]))
		var t0 := Time.get_ticks_msec()
		for i in int(s.get("settle", 4)):
			await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_jpg(s.out, 0.93)
		print("STILL ", s.out, " ", (Time.get_ticks_msec() - t0) / float(s.get("settle", 4)), " ms/frame")
	get_tree().quit()
