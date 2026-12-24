extends Node
## Builds the project's resources from the Blender models: meshes, materials, props, sources, Heart, robot, level.
## Run once after changing a model:   godot --headless res://tools/build.tscn
## Everything it writes is an ordinary scene or resource: open it and edit it in Godot afterwards.

const NAVY := Color(0.05, 0.09, 0.2)
var mats := {}
var meshes := {}


func _ready() -> void:
	DirAccess.make_dir_recursive_absolute("res://meshes")
	_materials()
	_meshes()
	_props()
	for c in 3:
		_source(c)
	_heart()
	_robot()
	_pebble()
	_level()
	print("BUILD OK")
	get_tree().quit()


# ── helpers ──
func put(parent: Node, node: Node, id: String) -> Node:
	node.name = id
	parent.add_child(node)
	return node


func own(node: Node, root: Node) -> void:
	for c in node.get_children():
		c.owner = root
		if c.scene_file_path == "":
			own(c, root)


func save_scene(root: Node, path: String) -> void:
	own(root, root)
	var p := PackedScene.new()
	p.pack(root)
	assert(ResourceSaver.save(p, path) == OK)
	root.free()


func mesh_node(id: String, layer := 1, shadow := true) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = meshes[id]
	m.layers = layer
	if not shadow:
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return m


# ── materials ──
func shader_mat(id: String, shader: String, params := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/%s.gdshader" % shader)
	var tex := {"chisel": "chisel_n", "noise_tex": "noise", "waves": "water_n", "caustics": "caustics"}
	for u in m.shader.get_shader_uniform_list():
		if tex.has(u.name):
			m.set_shader_parameter(u.name, load("res://textures/%s.png" % tex[u.name]))
	for k in params:
		m.set_shader_parameter(k, params[k])
	var path := "res://materials/%s.tres" % id
	ResourceSaver.save(m, path)
	mats[id] = load(path)
	return mats[id]


func std_mat(id: String, color: Color, rough := 0.5, metal := 0.0, more := {}) -> void:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	m.metallic = metal
	for k in more:
		m.set(k, more[k])
	ResourceSaver.save(m, "res://materials/%s.tres" % id)
	mats[id] = load("res://materials/%s.tres" % id)


func _materials() -> void:
	var teal := {"glow_a": Color(0.02, 0.88, 0.74), "glow_b": Color(0.16, 0.50, 1.0)}
	shader_mat("rock", "stone", {"channel": 2, "early": 0.75, "scale": 0.24, "stone_a": Color(0.13, 0.17, 0.27), "stone_b": Color(0.25, 0.30, 0.42), "moss_amount": 0.85, "relief": 0.8})
	shader_mat("stone", "stone", {"channel": 2})
	shader_mat("stone_heart", "stone", {"channel": 3, "stone_a": Color(0.20, 0.22, 0.32), "stone_b": Color(0.38, 0.39, 0.48), "moss_amount": 0.15, "rim_power": 0.3, "scale": 0.3, "inlay_glow": 4.2})
	shader_mat("stone_bloom", "stone", {"channel": 0, "inlay_color": Color(0.08, 0.95, 0.88)})
	shader_mat("stone_tide", "stone", {"channel": 1, "inlay_color": Color(0.52, 0.32, 1.0)})
	shader_mat("petal", "stone", {"channel": 3, "stone_a": Color(0.30, 0.26, 0.30), "stone_b": Color(0.55, 0.44, 0.40), "moss_amount": 0.0, "scale": 0.5, "relief": 0.35, "rim_power": 0.5, "rim_color": Color(0.9, 0.6, 0.5), "inlay_glow": 3.0})
	shader_mat("ground", "ground")
	shader_mat("crystal", "crystal", {"channel": 0})
	shader_mat("crystal_violet", "crystal", {"channel": 1, "deep": Color(0.06, 0.04, 0.20), "core": Color(0.55, 0.30, 1.0), "edge": Color(0.40, 0.85, 1.0)})
	shader_mat("grass", "flora", {"body_color": Color(0.03, 0.25, 0.20), "glow_a": Color(0.02, 0.75, 0.50), "glow_b": Color(0.04, 0.45, 0.85), "glow": 0.45, "wind": 0.16, "droop": 0.75, "sleep_size": 0.50, "flat_normal": 0.75})
	shader_mat("leaf", "flora", teal.merged({"glow": 1.5, "sleep_size": 0.38, "droop": 0.6}))
	shader_mat("bells", "flora", {"glow_a": Color(0.10, 0.80, 1.0), "glow_b": Color(0.42, 0.40, 1.0), "glow": 1.5, "droop": 0.35, "sleep_size": 0.7, "wind": 0.12})
	shader_mat("bells_bead", "flora", {"glow_a": Color(0.2, 0.9, 1.0), "glow_b": Color(0.45, 0.5, 1.0), "glow": 2.4, "droop": 0.35, "sleep_size": 0.7, "wind": 0.12})
	var violet := {"channel": 1, "glow_a": Color(0.62, 0.25, 1.0), "glow_b": Color(1.0, 0.30, 0.72), "body_color": Color(0.20, 0.10, 0.36), "sleep_color": Color(0.13, 0.13, 0.25), "droop": 0.0, "wind": 0.03, "sleep_size": 0.6}
	shader_mat("shroom", "flora", violet.merged({"glow": 1.5}))
	shader_mat("shroom_gill", "flora", violet.merged({"glow": 2.6, "gills": 1.0}))
	shader_mat("shroom_bead", "flora", violet.merged({"glow": 3.4}))
	shader_mat("flower", "flora", {"channel": 2, "glow_a": Color(1.0, 0.50, 0.10), "glow_b": Color(1.0, 0.28, 0.22), "body_color": Color(0.62, 0.22, 0.07), "sleep_color": Color(0.16, 0.14, 0.22), "glow": 1.7, "petals": 1.0, "droop": 0.0, "wind": 0.05, "sleep_size": 0.6})
	shader_mat("flower_bead", "flora", {"channel": 2, "glow_a": Color(1.0, 0.80, 0.35), "glow_b": Color(1.0, 0.70, 0.3), "glow": 4.5, "droop": 0.0, "wind": 0.0, "sleep_size": 0.6})
	shader_mat("lily", "flora", violet.merged({"glow_b": Color(0.35, 0.55, 1.0), "glow": 1.8, "sleep_size": 0.8, "wind": 0.0}, true))
	var tree := {"droop": 0.0, "fold": 1.0, "sleep_size": 1.0, "sleep_color": Color(0.09, 0.14, 0.24)}
	shader_mat("bark", "stone", {"channel": 0, "scale": 0.55, "stone_a": Color(0.09, 0.10, 0.18), "stone_b": Color(0.20, 0.21, 0.32), "early": 1.0, "moss_amount": 0.55, "relief": 0.7, "inlay_color": Color(0.1, 0.9, 0.95), "rim_power": 0.25})
	shader_mat("canopy", "flora", tree.merged(teal).merged({"body_color": Color(0.04, 0.26, 0.40), "glow": 0.9, "wind": 0.22, "pattern": 0.55}))
	shader_mat("canopy_gill", "flora", tree.merged({"glow_a": Color(0.05, 0.80, 0.85), "glow_b": Color(0.35, 0.40, 1.0), "glow": 1.5, "gills": 1.0, "wind": 0.0}))
	shader_mat("canopy_bead", "flora", tree.merged({"glow_a": Color(0.05, 0.95, 0.80), "glow_b": Color(0.22, 0.42, 1.0), "glow": 1.05, "wind": 0.22}))
	shader_mat("water", "water")
	shader_mat("energy_line", "energy_line")
	shader_mat("mist", "mist")
	shader_mat("shell", "shell")
	shader_mat("accent", "shell", {"paint": Color(0.95, 0.36, 0.09), "worn": Color(0.45, 0.28, 0.22)})
	shader_mat("dark", "shell", {"paint": Color(0.10, 0.11, 0.15), "worn": Color(0.30, 0.31, 0.36), "rough": 0.35, "metal": 0.6, "rim_power": 0.2})
	std_mat("visor", Color(0.012, 0.016, 0.03), 0.06, 0.2, {"rim_enabled": true, "rim": 0.6, "clearcoat_enabled": true})
	shader_mat("eye", "spark", {"color": Color(0.25, 0.92, 1.0), "power": 1.1, "whiten": 0.0})
	shader_mat("spark", "spark", {"color": Color(1.0, 0.58, 0.16), "power": 1.9})
	shader_mat("star", "spark", {"color": Color(1.0, 0.55, 0.16), "power": 2.6})
	shader_mat("orb", "orb")
	shader_mat("pebble", "pebble")
	std_mat("glint", Color(0.9, 0.97, 1.0), 0.2, 0.0, {"emission_enabled": true, "emission": Color(0.85, 0.95, 1.0), "emission_energy_multiplier": 1.6})
	std_mat("glass", Color(1.0, 0.75, 0.45, 0.16), 0.05, 0.0, {"transparency": 1, "rim_enabled": true, "rim": 0.9, "cull_mode": 2})
	std_mat("scarf", Color(0.92, 0.26, 0.10), 0.85, 0.0, {"cull_mode": 2, "backlight_enabled": true, "backlight": Color(0.20, 0.05, 0.02), "rim_enabled": true, "rim": 0.25})
	for c in 4:
		shader_mat("shock_%d" % c, "ring_wave", {"color": Waves.COLORS[c]})
	shader_mat("beam", "beam")
	_glow_mat()


func _glow_mat() -> void:
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1)); g.set_color(1, Color(1, 1, 1, 0))
	g.add_point(0.18, Color(1, 1, 1, 0.75)); g.add_point(0.45, Color(1, 1, 1, 0.14))
	var t := GradientTexture2D.new()
	t.gradient = g; t.fill = GradientTexture2D.FILL_RADIAL; t.fill_from = Vector2(0.5, 0.5); t.fill_to = Vector2(1.0, 0.5); t.width = 64; t.height = 64
	std_mat("mote", Color(1.7, 1.7, 1.7), 1.0, 0.0, {"shading_mode": 0, "blend_mode": 1, "transparency": 1, "billboard_mode": 3, "billboard_keep_scale": true, "vertex_color_use_as_albedo": true, "albedo_texture": t, "disable_fog": true})


func _meshes() -> void:
	var over := {"crystal_d": "crystal", "socket_shard": "stone_bloom", "socket_well": "stone_tide", "well_ring_a": "stone_tide", "well_ring_b": "stone_tide"}
	for f in ["flora", "rocks", "crystals", "ruins", "sources", "heart", "robot", "pebble"]:
		var scene: Node = load("res://models/%s.glb" % f).instantiate()
		for n: MeshInstance3D in scene.find_children("*", "MeshInstance3D", true, false):
			var id := str(n.name)
			var m: ArrayMesh = n.mesh.duplicate()
			for s in m.get_surface_count():
				var slot := m.surface_get_material(s).resource_name
				if id.begins_with("shroom") or id == "coral":
					slot = {"leaf": "shroom", "gill": "shroom_gill", "bead": "shroom_bead"}[slot]
				elif id.begins_with("flower"):
					slot = {"leaf": "flower", "bead": "flower_bead"}[slot]
				elif id.begins_with("bells"):
					slot = {"leaf": "bells", "bead": "bells_bead"}[slot]
				elif id.begins_with("grass"):
					slot = "grass"
				elif id == "pebble_sprout":
					slot = {"leaf": "leaf", "bead": "bells_bead"}[slot]
				elif id == "lily":
					slot = {"leaf": "lily", "bead": "flower_bead"}[slot]
				elif id == "vines":
					slot = {"leaf": "canopy", "bead": "canopy_bead"}[slot]
				elif f == "heart" and slot == "stone":
					slot = "stone_heart"
				elif over.has(id):
					slot = over[id]
				m.surface_set_material(s, mats[slot])
			ResourceSaver.save(m, "res://meshes/%s.res" % id, ResourceSaver.FLAG_COMPRESS)
			meshes[id] = load("res://meshes/%s.res" % id)
		scene.free()
	for id in ["a", "b", "c"]:   # violet variants of the crystals
		var m: ArrayMesh = meshes["crystal_" + id].duplicate()
		m.surface_set_material(0, mats["crystal_violet"])
		ResourceSaver.save(m, "res://meshes/crystal_violet_%s.res" % id, ResourceSaver.FLAG_COMPRESS)
		meshes["crystal_violet_" + id] = load("res://meshes/crystal_violet_%s.res" % id)


# ── props: one scene per object, with its collision ──
func _props() -> void:
	for id in ["arch", "arch_broken", "pillar", "pillar_tall", "pillar_broken", "obelisk", "plaza", "moongate", "ring_giant", "stairs", "stone_a", "stone_b", "stone_c", "cliff_a", "cliff_b", "cliff_c", "rock_a", "rock_b", "rock_c", "rock_d", "rock_e", "crystal_d", "base", "horn"]:
		var root := StaticBody3D.new()
		root.name = id.to_pascal_case()
		put(root, mesh_node(id), "Mesh")
		if id in ["plaza", "base", "stairs"]:   # walkable: simple smooth shapes, so that feet never catch on a joint
			for s in {"plaza": [[3.12, 0.0, 0.17]], "base": [[8.6, -0.8, 0.6], [6.7, 0.0, 1.15], [4.9, 0.0, 1.7], [3.2, 0.0, 2.25]], "stairs": []}[id]:
				put(root, disc_shape(s[0], s[1], s[2]), "Shape%d" % root.get_child_count())
			if id == "plaza":   # a wide bevel, so the robot walks onto it
				var pts := PackedVector3Array()
				for k in 24:
					var a := TAU * k / 24.0
					pts.append(Vector3(cos(a) * 3.0, 0.17, sin(a) * 3.0))
					pts.append(Vector3(cos(a) * 3.9, -0.12, sin(a) * 3.9))
				var hull := ConvexPolygonShape3D.new()
				hull.points = pts
				root.get_node("Shape1").shape = hull
				root.get_node("Shape1").position = Vector3.ZERO
			if id == "stairs":
				var ramp := CollisionShape3D.new()
				var bx := BoxShape3D.new()
				bx.size = Vector3(3.4, 0.4, 4.4)
				ramp.shape = bx
				ramp.rotation.x = atan2(0.24, 0.62)
				ramp.position = Vector3(0, 0.55, -1.42)
				put(root, ramp, "Shape")
			save_scene(root, "res://props/%s.tscn" % id)
			continue
		var c := CollisionShape3D.new()
		c.shape = meshes[id].create_trimesh_shape()
		put(root, c, "Shape")
		save_scene(root, "res://props/%s.tscn" % id)
	for id in ["tree_a", "tree_b", "tree_c"]:
		var root := StaticBody3D.new()
		root.name = id.to_pascal_case()
		put(root, mesh_node(id), "Mesh")
		var h: float = {"tree_a": 9.5, "tree_b": 13.0, "tree_c": 6.2}[id]
		var c := CollisionShape3D.new()
		var cyl := CylinderShape3D.new()
		cyl.radius = h * 0.085; cyl.height = h * 0.7
		c.shape = cyl
		c.position.y = h * 0.35
		put(root, c, "Shape")
		var l := LifeLight.new()
		l.position = Vector3(0, h * 0.62, 0)
		l.omni_range = h * 1.05
		l.full_energy = 2.2
		l.light_color = Color(0.20, 0.85, 1.0)
		l.light_volumetric_fog_energy = 1.0
		put(root, l, "Glow")
		save_scene(root, "res://props/%s.tscn" % id)


func disc_shape(r: float, y0: float, y1: float) -> CollisionShape3D:
	var c := CollisionShape3D.new()
	var cyl := CylinderShape3D.new()
	cyl.radius = r; cyl.height = y1 - y0
	c.shape = cyl
	c.position.y = (y0 + y1) / 2.0
	return c


# ── particles ──
func particles(color: Color, amount: int, life: float, opt := {}) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.amount = amount
	p.lifetime = life
	p.one_shot = opt.get("one_shot", false)
	p.explosiveness = opt.get("explosive", 0.0)
	p.emitting = opt.get("emitting", false)
	p.preprocess = opt.get("preprocess", 0.0)
	p.visibility_aabb = AABB(Vector3(-30, -20, -30), Vector3(60, 60, 60))
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.layers = opt.get("layers", 1)
	p.local_coords = opt.get("local", false)
	var m := ParticleProcessMaterial.new()
	m.emission_shape = opt.get("shape", ParticleProcessMaterial.EMISSION_SHAPE_SPHERE)
	m.emission_sphere_radius = opt.get("radius", 0.4)
	m.emission_box_extents = opt.get("box", Vector3.ONE)
	m.emission_ring_axis = Vector3.UP
	m.emission_ring_radius = opt.get("radius", 0.4)
	m.emission_ring_inner_radius = opt.get("inner", 0.0)
	m.emission_ring_height = opt.get("ring_h", 0.2)
	m.direction = opt.get("dir", Vector3.UP)
	m.spread = opt.get("spread", 180.0)
	m.initial_velocity_min = opt.get("v", Vector2(0, 0)).x
	m.initial_velocity_max = opt.get("v", Vector2(0, 0)).y
	m.gravity = opt.get("gravity", Vector3.ZERO)
	m.damping_min = opt.get("damping", 0.0)
	m.damping_max = opt.get("damping", 0.0) * 1.4
	m.radial_accel_min = opt.get("radial", 0.0)
	m.radial_accel_max = opt.get("radial", 0.0) * 1.4
	m.scale_min = opt.get("size", Vector2(0.05, 0.12)).x
	m.scale_max = opt.get("size", Vector2(0.05, 0.12)).y
	m.turbulence_enabled = opt.get("turbulence", 0.0) > 0.0
	m.turbulence_noise_strength = opt.get("turbulence", 0.0)
	m.turbulence_noise_scale = 2.2
	m.turbulence_influence_min = 0.04
	m.turbulence_influence_max = 0.12
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 0)); g.set_color(1, Color(color.r, color.g, color.b, 0))
	g.add_point(opt.get("fade_in", 0.08), Color(1, 1, 1, 1).lerp(color, 0.7)); g.add_point(0.4, color)
	var gt := GradientTexture1D.new()
	gt.gradient = g
	m.color_ramp = gt
	var cu := Curve.new()
	cu.add_point(Vector2(0, 0.5)); cu.add_point(Vector2(0.15, 1.0)); cu.add_point(Vector2(1, 0.15))
	var ct := CurveTexture.new()
	ct.curve = cu
	m.scale_curve = ct
	p.process_material = m
	var q := QuadMesh.new()
	q.material = mats["mote"]
	p.draw_pass_1 = q
	return p


func cylinder(mat: String, h := 1.0, r := 1.0) -> MeshInstance3D:
	var c := CylinderMesh.new()
	c.top_radius = r; c.bottom_radius = r; c.height = h; c.radial_segments = 64; c.rings = 1; c.cap_top = false; c.cap_bottom = false
	var n := MeshInstance3D.new()
	n.mesh = c
	n.material_override = mats[mat]
	n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return n


# ── the three sources ──
func _source(channel: int) -> void:
	var root := SparkSource.new()
	root.name = ["SourceBloom", "SourceTide", "SourceEmber"][channel]
	root.channel = channel
	var color := Waves.COLORS[channel]
	var body := StaticBody3D.new()
	put(root, body, "Base")
	var base: String = ["socket_shard", "socket_well", "socket_sun"][channel]
	put(body, mesh_node(base), "Mesh")
	put(body, disc_shape([1.35, 1.6, 1.75][channel], -0.2, 1.4), "Shape")
	var fl := Node3D.new()
	put(root, fl, "Floating")
	match channel:
		0:
			fl.position.y = 1.72
			var a := put(fl, mesh_node("shard"), "Shard") as Node3D
			var b := put(fl, mesh_node("shard_bits"), "Bits") as Node3D
			root.spinning = [a, b]
			root.spin_axis = [Vector3.UP, Vector3.DOWN]
			root.asleep_pose = [Vector3(0.16, 0.3, 0.12), Vector3(0.1, 0, -0.2)]
		1:
			fl.position.y = 1.75
			var orb := MeshInstance3D.new()
			var s := SphereMesh.new()
			s.radius = 0.62; s.height = 1.24; s.radial_segments = 48; s.rings = 32
			orb.mesh = s
			orb.material_override = mats["orb"]
			put(fl, orb, "Orb")
			var a := put(fl, mesh_node("well_ring_a"), "RingA") as Node3D
			var b := put(fl, mesh_node("well_ring_b"), "RingB") as Node3D
			root.spinning = [a, b]
			root.spin_axis = [Vector3(1, 0, 0.35), Vector3(0.3, 0, 1)]
			root.asleep_pose = [Vector3(0.30, 0.0, 0.18), Vector3(1.15, 0.5, -0.2)]
			root.lift = 0.45
		2:
			fl.position.y = 2.05
			var a := put(fl, mesh_node("sun_disc"), "Disc") as Node3D
			var core := mesh_node("sun_core")
			core.material_override = mats["star"]
			put(a, core, "Core")
			root.spinning = [a]
			root.spin_axis = [Vector3(0, 0, 1)]
			root.asleep_pose = [Vector3(-0.35, 0.0, 0.2)]
			root.lift = 0.3
	var l := OmniLight3D.new()
	l.position.y = 2.0
	l.light_color = color
	l.light_energy = 0.0
	l.omni_range = 11.0
	l.shadow_enabled = false
	put(root, l, "Light")
	var burst := particles(color, 420, 1.9, {"one_shot": true, "explosive": 0.96, "radius": 0.35, "v": Vector2(2, 13), "damping": 6.0, "gravity": Vector3(0, -0.6, 0), "size": Vector2(0.02, 0.10), "turbulence": 1.2, "fade_in": 0.01})
	burst.position.y = 1.9
	put(root, burst, "Burst")
	var rise := particles(color, 70, 3.8, {"shape": ParticleProcessMaterial.EMISSION_SHAPE_RING, "radius": 1.5, "inner": 0.5, "v": Vector2(0.4, 1.1), "spread": 12.0, "size": Vector2(0.03, 0.10), "turbulence": 0.8})
	if channel == 1:   # the well becomes a fountain
		rise = particles(color.lerp(Color(0.5, 0.8, 1.0), 0.35), 460, 1.5, {"shape": ParticleProcessMaterial.EMISSION_SHAPE_RING, "radius": 0.9, "inner": 0.1, "v": Vector2(3.0, 6.2), "spread": 20.0, "gravity": Vector3(0, -7.5, 0), "size": Vector2(0.025, 0.10), "fade_in": 0.05})
	rise.position.y = 0.6 if channel != 1 else 1.0
	put(root, rise, "Rise")
	var shock := cylinder("shock_%d" % channel)
	shock.position.y = 0.4
	put(root, shock, "Shock")
	var bolt := MeshInstance3D.new()
	var bm := SphereMesh.new()
	bm.radius = 0.085; bm.height = 0.17; bm.radial_segments = 16; bm.rings = 8
	bolt.mesh = bm
	bolt.material_override = mats["spark"]
	bolt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	put(root, bolt, "Bolt")
	var bl := OmniLight3D.new()
	bl.light_color = Color(1.0, 0.6, 0.25); bl.light_energy = 3.0; bl.omni_range = 4.0
	put(bolt, bl, "Light")
	put(bolt, particles(Color(1.0, 0.5, 0.12), 90, 0.5, {"radius": 0.03, "v": Vector2(0.1, 0.7), "size": Vector2(0.04, 0.16), "fade_in": 0.02}), "Trail")
	save_scene(root, "res://scenes/%s.tscn" % str(root.name).to_snake_case())


func _heart() -> void:
	var root := Heart.new()
	root.name = "Heart"
	var base: Node = load("res://props/base.tscn").instantiate()
	put(root, base, "Base")
	for i in 4:
		var h: Node3D = load("res://props/horn.tscn").instantiate()
		h.rotation.y = TAU * (i + 0.5) / 4.0
		put(root, h, "Horn%d" % i)
	var core := Node3D.new()
	core.position.y = 14.0
	put(root, core, "Core")
	for id in ["ring_a", "ring_b", "ring_c"]:
		put(core, mesh_node(id), id.to_pascal_case())
	var fl := Node3D.new()
	fl.position.y = -2.0
	put(core, fl, "Flower")
	for i in 12:
		var arm := Node3D.new()
		arm.rotation.y = TAU * i / 12.0
		put(fl, arm, "Petal%d" % i)
		var hinge := mesh_node("petal")
		put(arm, hinge, "Mesh")
	var star := MeshInstance3D.new()
	var s := SphereMesh.new()
	s.radius = 1.35; s.height = 2.7; s.radial_segments = 48; s.rings = 24
	star.mesh = s
	star.material_override = mats["star"]
	star.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	put(core, star, "Star")
	var l := OmniLight3D.new()
	l.light_color = Color(1.0, 0.68, 0.36); l.omni_range = 60.0; l.omni_attenuation = 1.1; l.light_energy = 0.0; l.shadow_enabled = false
	put(core, l, "Light")
	var beam := cylinder("beam", 120.0, 1.25)
	beam.position.y = 14.0 + 60.0
	put(root, beam, "Beam")
	var shock := cylinder("shock_3")
	shock.position.y = 1.5
	put(root, shock, "Shock")
	var gold := Color(1.0, 0.62, 0.25)
	var gather := particles(gold, 420, 1.6, {"radius": 11.0, "radial": -14.0, "size": Vector2(0.06, 0.16), "fade_in": 0.3})
	gather.position.y = 14.0
	put(root, gather, "Gather")
	for c in 2:
		var g := particles(Waves.COLORS[c], 320, 1.5, {"radius": 12.0, "radial": -15.0, "size": Vector2(0.07, 0.19), "fade_in": 0.3})
		g.position.y = 14.0
		put(root, g, ["GatherBloom", "GatherTide"][c])
	var burst := particles(gold, 1500, 3.6, {"one_shot": true, "explosive": 0.97, "radius": 1.5, "v": Vector2(8, 34), "damping": 9.0, "gravity": Vector3(0, -1.2, 0), "size": Vector2(0.05, 0.20), "turbulence": 1.6, "fade_in": 0.01})
	burst.position.y = 14.0
	put(root, burst, "Burst")
	var embers := particles(gold, 500, 9.0, {"shape": ParticleProcessMaterial.EMISSION_SHAPE_BOX, "box": Vector3(26, 7, 26), "v": Vector2(0.2, 0.9), "spread": 40.0, "size": Vector2(0.05, 0.16), "turbulence": 1.0, "fade_in": 0.2})
	embers.position = Vector3(0, 6, 12)
	put(root, embers, "Embers")
	save_scene(root, "res://scenes/heart.tscn")


func _robot() -> void:
	var root := Robot.new()
	root.name = "Robot"
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.30; cap.height = 1.15
	cs.shape = cap
	cs.position.y = 0.575
	put(root, cs, "Shape")
	root.floor_snap_length = 0.35
	root.floor_max_angle = deg_to_rad(50.0)
	var rig := Node3D.new()
	put(root, rig, "Rig")
	var part := func(parent: Node, mesh: String, id: String, p: Vector3) -> Node3D:
		var n := mesh_node(mesh, 4)
		n.position = p
		return put(parent, n, id)
	part.call(rig, "body", "Body", Vector3(0, 0.47, 0))
	var head: Node3D = part.call(rig, "head", "Head", Vector3(0, 0.70, 0))
	part.call(head, "eye", "EyeL", Vector3(-0.105, 0.245, 0.302))
	part.call(head, "eye", "EyeR", Vector3(0.105, 0.245, 0.302))
	var lan: Node3D = part.call(rig, "lantern", "Lantern", Vector3(0, 0.56, -0.315))
	part.call(lan, "spark", "Spark", Vector3(0, 0.015, 0)).cast_shadow = 0
	part.call(lan, "lantern_glass", "Glass", Vector3.ZERO).cast_shadow = 0
	part.call(rig, "arm_l", "ArmL", Vector3(-0.262, 0.555, 0))
	part.call(rig, "arm_r", "ArmR", Vector3(0.262, 0.555, 0))
	part.call(rig, "leg_l", "LegL", Vector3(-0.115, 0.27, 0))
	part.call(rig, "leg_r", "LegR", Vector3(0.115, 0.27, 0))
	var l := OmniLight3D.new()
	l.light_color = Color(1.0, 0.58, 0.24); l.light_energy = 1.5; l.omni_range = 5.0; l.position = Vector3(0, 0.0, -0.42)
	l.light_cull_mask = 0xFFFFF & ~4
	put(lan, l, "Light")
	var bg := OmniLight3D.new()   # softer light for the robot's own back
	bg.light_color = Color(1.0, 0.62, 0.28); bg.omni_range = 1.4; bg.position = Vector3(0, 0.05, -0.3); bg.light_cull_mask = 4
	put(lan, bg, "BodyGlow")
	var hl := OmniLight3D.new()
	hl.light_color = Color(1.0, 0.62, 0.28); hl.light_energy = 0.0; hl.omni_range = 3.5; hl.position = Vector3(0, 0.62, 0.42)
	put(rig, hl, "HandsLight")
	var carried := Node3D.new()   # the spark between the hands
	carried.position = Vector3(0, 0.7, 0.52)
	put(rig, carried, "Carried")
	var ball := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.078; sm.height = 0.156; sm.radial_segments = 24; sm.rings = 12
	ball.mesh = sm
	ball.material_override = mats["spark"]
	ball.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ball.layers = 4
	put(carried, ball, "Ball")
	put(carried, particles(Color(1.0, 0.55, 0.14), 70, 1.1, {"radius": 0.12, "v": Vector2(0.08, 0.60), "gravity": Vector3(0, 0.6, 0), "size": Vector2(0.014, 0.055), "turbulence": 0.8, "fade_in": 0.05, "layers": 4}), "Dust")
	var cl := OmniLight3D.new()
	cl.light_color = Color(1.0, 0.62, 0.28); cl.light_energy = 0.55; cl.omni_range = 4.5; cl.light_specular = 0.4
	cl.position = Vector3(0, 0.05, 0.25)
	put(carried, cl, "Light")
	var knot := Node3D.new()
	knot.position = Vector3(-0.15, 0.665, -0.13)
	put(rig, knot, "ScarfKnot")
	var collar := MeshInstance3D.new()   # the scarf's loop around the neck
	var t := TorusMesh.new()
	t.inner_radius = 0.135; t.outer_radius = 0.235; t.rings = 24; t.ring_segments = 10
	collar.mesh = t
	collar.material_override = mats["scarf"]
	collar.position = Vector3(0, 0.675, 0)
	collar.layers = 4
	collar.scale = Vector3(1, 0.85, 0.95)
	put(rig, collar, "Collar")
	var sc := Scarf.new()
	sc.material_override = mats["scarf"]
	sc.anchor = knot
	sc.layers = 4
	put(root, sc, "Scarf")
	save_scene(root, "res://scenes/robot.tscn")


# ── the pebbles ──
func _pebble() -> void:
	var root := Pebble.new()
	root.name = "Pebble"
	var body := Node3D.new()
	put(root, body, "Body")
	var coat := func(parent: Node, id: String, n: String) -> MeshInstance3D:
		var m := mesh_node(id)
		if id in ["pebble_body", "pebble_feet"]: m.set_meta("coat", true)
		return put(parent, m, n)
	coat.call(body, "pebble_body", "Stone")
	coat.call(body, "pebble_sprout", "Sprout")
	for sx in [-1, 1]:
		var e: Node3D = coat.call(body, "pebble_eye", "EyeL" if sx < 0 else "EyeR")
		e.position = Vector3(0.135 * sx, 0.075, 0.405)
		e.rotation = Vector3(-0.12, 0.24 * sx, 0)
		var g := mesh_node("pebble_glint", 1, false)
		g.position = Vector3(-0.012, 0.030, 0.026)
		put(e, g, "Glint")
	coat.call(root, "pebble_feet", "Feet")
	save_scene(root, "res://scenes/pebble.tscn")


# ── the valley ──
func layer(id: String, names: Array, density: float, opt := {}) -> ScatterLayer:
	var l := ScatterLayer.new()
	l.resource_name = id
	var ms: Array[Mesh] = []
	for n in names:
		ms.append(meshes[n])
	l.meshes = ms
	l.density = density
	for k in opt:
		l.set(k, opt[k])
	ResourceSaver.save(l, "res://materials/layer_%s.tres" % id)
	return load("res://materials/layer_%s.tres" % id)


func _level() -> void:
	var root := Node3D.new()
	root.name = "TheLastSpark"
	var preview := WavePreview.new()
	put(root, preview, "WavePreview")

	# sky, fog, light
	var atm := Atmosphere.new()
	put(root, atm, "Atmosphere")
	var env := Environment.new()
	var sky := Sky.new()
	sky.sky_material = shader_mat("sky", "sky")
	sky.radiance_size = Sky.RADIANCE_SIZE_128
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.0
	env.tonemap_white = 6.0
	env.glow_enabled = true
	env.glow_intensity = 0.75
	env.glow_bloom = 0.04
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	env.glow_hdr_threshold = 0.95
	for i in 7:
		env.set("glow_levels/%d" % (i + 1), [0.4, 0.8, 1.0, 0.8, 0.5, 0.25, 0.0][i])
	env.ssao_enabled = true
	env.ssao_radius = 1.4
	env.ssao_intensity = 1.8
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_sky_affect = 0.0
	env.fog_height = 0.4
	env.fog_height_density = 0.05
	env.fog_sun_scatter = 0.12
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.06
	ResourceSaver.save(env, "res://materials/environment.tres")
	var we := WorldEnvironment.new()
	we.environment = load("res://materials/environment.tres")
	put(atm, we, "WorldEnvironment")
	var moon := DirectionalLight3D.new()
	moon.basis = Basis.looking_at(Vector3(-0.42, -0.62, 0.52), Vector3.UP)
	moon.shadow_enabled = true
	moon.directional_shadow_max_distance = 75.0
	moon.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	moon.shadow_blur = 1.6
	put(atm, moon, "Moon")
	var fill := DirectionalLight3D.new()
	fill.basis = Basis.looking_at(Vector3(0.35, -0.45, -0.8), Vector3.UP)
	fill.light_color = Color(0.42, 0.5, 0.9)
	fill.light_energy = 0.28
	fill.light_specular = 0.2
	put(atm, fill, "Fill")
	atm.moon = moon; atm.fill = fill; atm.environment = we

	# ground and water
	var land := Land.new()
	land.material = mats["ground"]
	put(root, land, "Land")
	var water := Water.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(64, 60); pm.subdivide_width = 63; pm.subdivide_depth = 59
	water.mesh = pm
	water.material_override = mats["water"]
	water.layers = 2
	water.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	water.position = Vector3(0, 0, -14)
	put(root, water, "Water")

	# gardens
	var garden := Garden.new()
	garden.layers = [
		layer("grass", ["grass_a", "grass_b", "grass_c"], 520.0, {"size": Vector2(0.6, 1.35), "clump": 0.30, "clump_size": 7.0, "path_gap": 1.05, "border": Vector2(0, 40), "see_from": 48.0, "salt": 1}),
		layer("ferns", ["fern_a", "fern_b"], 34.0, {"size": Vector2(0.5, 1.2), "clump": 0.40, "clump_size": 8.0, "path_gap": 1.35, "border": Vector2(0, 44), "salt": 2}),
		layer("bells", ["bells_a", "bells_b"], 11.0, {"size": Vector2(0.55, 1.15), "clump": 0.50, "clump_size": 10.0, "path_gap": 1.7, "border": Vector2(0, 42), "reflected": true, "salt": 3}),
		layer("flowers", ["flower_a", "flower_a", "flower_b"], 34.0, {"size": Vector2(0.6, 1.25), "clump": 0.60, "clump_size": 6.0, "path_gap": 1.2, "border": Vector2(0, 40), "salt": 4}),
		layer("mushrooms", ["shroom_a", "shroom_b", "shroom_c"], 7.5, {"size": Vector2(0.45, 1.3), "clump": 0.50, "clump_size": 11.0, "path_gap": 1.8, "height": Vector2(0.10, 5.0), "reflected": true, "salt": 5}),
		layer("coral", ["coral"], 14.0, {"size": Vector2(0.5, 1.2), "clump": 0.45, "clump_size": 7.0, "height": Vector2(-0.35, 0.35), "path_gap": 2.0, "reflected": true, "salt": 6}),
		layer("lilies", ["lily"], 34.0, {"size": Vector2(0.6, 1.7), "clump": 0.55, "clump_size": 5.0, "height": Vector2(-1.0, -0.12), "path_gap": 2.0, "flatness": 0.0, "tilt": 0.0, "on_water": true, "salt": 7}),
		layer("crystals", ["crystal_a", "crystal_b", "crystal_c", "crystal_violet_a"], 3.6, {"size": Vector2(0.5, 1.15), "clump": 0.52, "clump_size": 9.0, "path_gap": 2.0, "flatness": 0.55, "border": Vector2(0, 46), "reflected": true, "sink": 0.1, "salt": 8}),
		layer("rocks", ["rock_a", "rock_b", "rock_c", "rock_e"], 7.0, {"size": Vector2(0.18, 0.75), "clump": 0.42, "clump_size": 6.0, "path_gap": 1.7, "height": Vector2(-0.6, 9.0), "flatness": 0.4, "shadows": true, "reflected": true, "sink": 0.25, "tilt": 0.3, "border": Vector2(0, 50), "salt": 9}),
	] as Array[ScatterLayer]
	garden.clearings = [Vector3(0, 13, 2.4), Vector3(17, -5, 2.7), Vector3(-19, -9, 3.1), Vector3(0, -30, 9.4), Vector3(0, 30, 1.8), Vector3(20.6, -0.2, 2.6), Vector3(-22.4, -4.2, 3.0)] as Array[Vector3]
	put(root, garden, "Garden")

	# composed by hand: name, x, z, yaw, scale, height offset
	var trees := put(root, Node3D.new(), "Trees")
	for t in [["tree_b", -7.8, -0.6, 20, 0.9], ["tree_a", 7.2, 2.2, 200, 0.95], ["tree_c", -4.4, 8.2, 60, 0.85], ["tree_c", 4.5, 9.2, 250, 0.72], ["tree_a", -13.5, 19.0, 90, 1.1], ["tree_b", 14.5, 18.0, 160, 0.95], ["tree_c", 6.2, 23.0, 10, 1.0], ["tree_a", 26.5, 5.0, 30, 1.2], ["tree_b", -28.0, 4.0, 300, 1.1], ["tree_c", 22.0, -13.5, 110, 1.05], ["tree_a", -25.5, -17.0, 210, 1.05], ["tree_c", -14.5, -16.5, 340, 0.9], ["tree_b", 21.0, -30.0, 80, 1.2], ["tree_b", -20.0, -36.0, 45, 1.15], ["tree_c", 11.0, -43.0, 0, 1.3], ["tree_c", -8.0, 26.0, 120, 0.8]]:
		_place(trees, t)
	var ruins := put(root, Node3D.new(), "Ruins")
	for r in [["arch", 0.6, 23.4, 4, 1.0], ["arch_broken", -11.7, 4.4, 36, 0.95], ["arch", 11.2, 4.4, -46, 0.95], ["moongate", 21.6, -9.4, -48, 1.0], ["obelisk", -14.6, -5.2, 25, 0.9], ["obelisk", -22.6, -13.6, 60, 1.05], ["obelisk", 10.8, -22.5, 0, 1.25], ["obelisk", -10.8, -22.5, 0, 1.25],
			["pillar", -4.6, -3.2, 0, 1.0, 0.25], ["pillar", 4.6, -3.2, 40, 1.0, 0.25], ["pillar_broken", -5.0, -8.6, 10, 1.0, 0.25], ["pillar", 5.0, -8.6, 70, 1.08, 0.25], ["pillar_tall", -5.6, -14.2, 0, 0.9, 0.2], ["pillar_tall", 5.6, -14.2, 20, 0.9, 0.2],
			["pillar_tall", -24.5, -5.0, 0, 0.95], ["pillar_broken", -21.4, -3.6, 0, 1.1], ["pillar", -14.2, -12.8, 0, 1.0], ["pillar", 13.2, -10.2, 0, 0.9], ["pillar_broken", 24.6, -1.6, 0, 1.0], ["pillar_broken", 3.6, 17.6, 0, 0.8], ["stone_c", -3.9, 15.2, 30, 0.9], ["stone_a", 3.2, 9.4, 70, 0.8], ["stone_b", -7.4, 13.4, 10, 0.9],
			["ring_giant", -33.0, -30.0, 38, 1.5, -3.0], ["ring_giant", 36.0, -24.0, -58, 1.7, -4.0], ["ring_giant", 6.0, -64.0, 8, 2.3, -10.0]]:
		_place(ruins, r)
	for i in 10:   # the causeway: a string of round pavings
		var z := 3.2 - i * 2.45
		_place(ruins, ["plaza", 0.22 * sin(i * 1.7), z, i * 37, 0.50, 0.0], 0.06 if z < 1.5 else NAN)
	for p in [["plaza", 0.0, 13.0, 0, 0.95, -0.08], ["plaza", 17.0, -5.0, 20, 0.85, -0.08], ["plaza", -19.0, -9.0, 50, 1.05, -0.08], ["plaza", 0.0, 30.5, 10, 0.7, -0.06], ["stairs", 0.0, -20.3, 0, 1.0, 0.0]]:
		_place(ruins, p)
	for v in [["vines", 0.6, 23.4, 4, 1.0, 6.0], ["vines", 11.2, 4.4, -46, 0.95, 5.7], ["vines", 21.6, -9.4, -48, 1.0, 4.7]]:
		var n := mesh_node("vines", 1, false)
		n.position = Vector3(v[1], Land.height(v[1], v[2]) + v[5], v[2])
		n.rotation.y = deg_to_rad(v[3])
		n.scale = Vector3.ONE * v[4]
		put(ruins, n, "Vines%d" % ruins.get_child_count())
	var cliffs := put(root, Node3D.new(), "Cliffs")
	var rng := RandomNumberGenerator.new()
	rng.seed = 12
	for i in 30:   # the wall of the valley, open towards the planet
		var a := TAU * i / 30.0 + rng.randf_range(-0.06, 0.06)
		var r := rng.randf_range(43.0, 49.0)
		var gap := absf(angle_difference(a, -PI / 2.0)) < 0.38
		_place(cliffs, [["cliff_a", "cliff_b", "cliff_c", "cliff_a"][i % 4] if not gap else "cliff_a", cos(a) * r, sin(a) * r - 2.0, rng.randf() * 360.0, rng.randf_range(0.95, 1.5) if not gap else 0.8, -1.5])
	for i in 26:   # far silhouettes in the mist
		var a := TAU * i / 26.0 + rng.randf_range(-0.09, 0.09)
		var r := rng.randf_range(78.0, 125.0)
		if absf(angle_difference(a, -1.25)) < 0.24: r = maxf(r, 112.0)     # room for the hill that sleeps behind the Heart
		var c := _place(cliffs, [["cliff_c", "cliff_b"][i % 2], cos(a) * r, sin(a) * r, rng.randf() * 360.0, rng.randf_range(2.2, 4.0), 0.0], -6.0)
		c.get_node("Shape").disabled = true
	for c in [["cliff_a", -16.0, 30.0, 0, 0.7, -1.5], ["cliff_a", 17.0, 28.0, 80, 0.75, -1.5], ["rock_d", -5.2, 20.0, 30, 1.5, 0.2], ["rock_c", 6.8, 17.0, 0, 1.4, 0.4], ["rock_d", 13.0, -0.6, 70, 1.3, 0.0], ["rock_c", -9.4, -5.6, 20, 1.5, 0.3], ["rock_a", 9.0, -6.0, 60, 1.5, 0.0], ["rock_b", -24.0, -10.0, 10, 1.6, 0.2], ["rock_d", -11.5, -30.5, 0, 1.6, 0.2], ["rock_c", 12.0, -33.0, 0, 1.8, 0.4]]:
		_place(cliffs, c)
	var gems := put(root, Node3D.new(), "Crystals")
	for c in [["crystal_d", -4.0, 10.8, 0, 0.75, -0.1], ["crystal_d", 4.4, 15.6, 60, 0.6, -0.1], ["crystal_d", -7.5, -1.0, 120, 1.0, 0.0], ["crystal_d", 8.2, 0.2, 200, 0.9, 0.0], ["crystal_d", 11.0, 11.5, 30, 1.0, 0.0], ["crystal_d", -16.0, 11.0, 90, 1.2, 0.0], ["crystal_d", 24.0, -3.0, 0, 1.2, 0.0], ["crystal_d", -9.8, -20.0, 45, 1.0, 0.1], ["crystal_d", 9.6, -17.5, 45, 1.1, 0.2]]:
		_place(gems, c)

	# energy lines, sources, Heart
	var lines := put(root, Node3D.new(), "EnergyLines")
	var routes := [
		[Vector2(0, 11.4), Vector2(-0.7, 7.0), Vector2(0.4, 2.0), Vector2(0, -4), Vector2(0, -12), Vector2(0, -21.4)],
		[Vector2(15.6, -6.0), Vector2(11.0, -10.0), Vector2(7.6, -16.0), Vector2(5.5, -22.6)],
		[Vector2(-17.0, -10.0), Vector2(-12.5, -10.6), Vector2(-8.4, -16.0), Vector2(-5.5, -22.6)]]
	var line_nodes: Array[EnergyLine] = []
	for c in 3:
		var l := EnergyLine.new()
		l.points = PackedVector2Array(routes[c])
		l.color = Waves.COLORS[c]
		l.width = 1.1
		l.layers = 2
		l.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		line_nodes.append(put(lines, l, ["LineBloom", "LineTide", "LineEmber"][c]))
	var sources := put(root, Node3D.new(), "Sources")
	for c in 3:
		var s: SparkSource = load("res://scenes/%s.tscn" % ["source_bloom", "source_tide", "source_ember"][c]).instantiate()
		var p: Vector2 = [Vector2(0, 13), Vector2(17, -5), Vector2(-19, -9)][c]
		s.position = Vector3(p.x, Land.height(p.x, p.y) + 0.05, p.y)
		s.rotation.y = [0.3, -0.62, 0.46][c]
		put(sources, s, ["SourceBloom", "SourceTide", "SourceEmber"][c])
		s.line = line_nodes[c]
	var heart: Node3D = load("res://scenes/heart.tscn").instantiate()
	heart.position = Vector3(0, 0.1, -30)
	put(root, heart, "Heart")

	# a few plants by hand between the paving stones, where the robot stands
	var sprigs := put(root, Node3D.new(), "Sprigs")
	for p in [["grass_b", -0.42, 16.75, 0.42], ["grass_a", 0.95, 16.55, 0.40], ["fern_b", -0.95, 16.2, 0.34], ["bells_a", 1.28, 15.75, 0.42], ["bells_b", -0.85, 15.55, 0.40], ["grass_c", 0.62, 17.0, 0.36], ["fern_a", 1.45, 16.35, 0.36], ["bells_a", -1.35, 16.0, 0.50], ["grass_a", -1.1, 16.6, 0.5], ["fern_b", 1.15, 17.1, 0.30]]:
		var n := mesh_node(p[0], 2, false)
		n.position = Vector3(p[1], Land.height(p[1], p[2]) + 0.05, p[2])
		n.rotation.y = p[1] * 7.0
		n.scale = Vector3.ONE * p[3]
		put(sprigs, n, "%s%d" % [str(p[0]).to_pascal_case(), sprigs.get_child_count()])

	# the pebbles: x, z, yaw, scale, channel
	var folk := put(root, Node3D.new(), "Pebbles")
	var coats := [Color(0.08, 0.52, 0.46), Color(0.42, 0.24, 0.80), Color(0.86, 0.42, 0.14), Color(0.60, 0.34, 0.50)]
	for p in [[-0.72, 15.05, 25, 0.46, 0], [1.22, 15.1, -30, 0.36, 0], [-1.32, 15.5, 30, 0.30, 0], [2.25, 14.2, -50, 0.66, 0], [-2.2, 13.9, 40, 0.74, 0], [-2.6, 16.2, 60, 0.42, 0], [2.7, 15.6, -60, 0.50, 0], [-3.4, 11.6, 60, 0.9, 0], [3.6, 12.2, -60, 0.8, 0],
			[14.8, -3.6, 100, 0.62, 1], [14.2, -5.2, 90, 0.8, 1], [19.6, -6.4, 200, 0.55, 1], [15.2, -8.0, 40, 0.7, 1], [18.6, -8.0, -30, 0.6, 1],
			[-16.4, -7.4, -120, 0.62, 2], [-16.2, -10.4, -90, 0.8, 2], [-17.2, -5.4, 170, 0.6, 2], [-17.6, -12.6, -40, 0.75, 2], [-21.8, -8.0, 80, 0.55, 2],
			[-2.2, 1.0, 20, 0.7, 1], [2.4, -1.0, -20, 0.6, 1], [-3.0, -20.6, 30, 0.8, 3], [3.2, -20.4, -30, 0.7, 3], [-5.2, -21.6, 40, 0.6, 3]]:
		var n: Pebble = load("res://scenes/pebble.tscn").instantiate()
		n.position = Vector3(p[0], Land.height(p[0], p[1]), p[1])
		n.rotation.y = deg_to_rad(p[2])
		n.scale = Vector3.ONE * p[3]
		n.channel = p[4]
		n.coat = coats[p[4]]
		n.seed_time = folk.get_child_count() * 1.37
		put(folk, n, "Pebble%d" % folk.get_child_count())
	var giant: Pebble = load("res://scenes/pebble.tscn").instantiate()   # the hill behind the Heart
	giant.position = Vector3(17.0, 7.0, -60.0)
	giant.rotation.y = deg_to_rad(-11.0)
	giant.scale = Vector3.ONE * 27.0
	giant.channel = 3
	giant.coat = Color(0.10, 0.50, 0.44)
	giant.lazy = 0.0
	giant.buried = 0.10
	put(root, giant, "Giant")

	# mist, spores, small lights
	var mist := put(root, Node3D.new(), "Mist")
	for m in [[-6, -2.0, 26, 5, 0.30], [9, -12, 30, 6, 0.32], [-12, -20, 34, 8, 0.38], [12, -36, 46, 11, 0.45], [-14, -44, 60, 15, 0.5], [18, -56, 80, 22, 0.55], [-22, 8, 24, 6, 0.3], [24, 10, 26, 7, 0.3], [0, -70, 130, 34, 0.6], [-60, -20, 70, 22, 0.5], [60, -14, 70, 22, 0.5]]:
		var n := MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(1, 1)
		n.mesh = q
		var mm: ShaderMaterial = mats["mist"].duplicate()
		mm.set_shader_parameter("density", m[4])
		n.material_override = mm
		n.scale = Vector3(m[2], m[3], 1)
		n.position = Vector3(m[0], m[3] * 0.32, m[1])
		n.layers = 2
		n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		n.extra_cull_margin = 40.0
		put(mist, n, "Mist%d" % mist.get_child_count())
	var spores := particles(Color(0.45, 0.85, 1.0), 420, 11.0, {"shape": ParticleProcessMaterial.EMISSION_SHAPE_BOX, "box": Vector3(24, 3.5, 26), "v": Vector2(0.05, 0.35), "size": Vector2(0.025, 0.075), "turbulence": 0.9, "emitting": true, "preprocess": 10.0, "fade_in": 0.25, "layers": 2})
	spores.position = Vector3(0, 3.2, 2)
	put(root, spores, "Spores")
	var lights := put(root, Node3D.new(), "LifeLights")
	for l in [[0, -4.0, 1.6, 10.8, 5, 1.6], [0, 4.4, 1.6, 15.6, 5, 1.4], [0, -7.5, 1.8, -1.0, 6, 1.8], [0, 8.2, 1.6, 0.2, 6, 1.8], [0, -4.5, 1.2, 19.0, 6, 1.2], [0, 4.5, 1.2, 21.0, 6, 1.2], [1, 13.0, 1.0, -9.0, 7, 1.8], [1, -8.0, 1.0, -12.0, 8, 1.8], [1, 6.0, 1.0, -19.0, 8, 1.6], [1, 21.0, 1.6, -7.5, 7, 2.0], [1, -3.0, 0.8, -7.0, 7, 1.2], [2, -22.0, 2.6, -13.0, 8, 2.2], [2, -14.0, 2.4, -5.5, 8, 2.0], [2, 10.8, 2.6, -21.5, 8, 2.0], [2, -10.8, 2.6, -21.5, 8, 2.0], [2, -11.6, 2.6, 5.6, 7, 1.8], [2, 11.6, 2.4, 5.2, 7, 1.8], [2, 0.6, 2.8, 23.0, 7, 1.5], [3, 0.0, 4.0, -19.0, 16, 2.5], [3, 0.0, 3.0, 8.0, 18, 1.2]]:
		var n := LifeLight.new()
		n.channel = l[0]
		n.position = Vector3(l[1], maxf(0.0, Land.height(l[1], l[3])) + l[2], l[3])
		n.omni_range = l[4]
		n.full_energy = l[5]
		n.light_color = [Color(0.15, 0.9, 1.0), Color(0.55, 0.35, 1.0), Color(1.0, 0.58, 0.22), Color(1.0, 0.7, 0.42)][l[0]]
		n.light_specular = 0.4
		put(lights, n, "Light%d" % lights.get_child_count())

	# the player
	var robot: Robot = load("res://scenes/robot.tscn").instantiate()
	robot.position = Vector3(0, Land.height(0, 30.5) + 0.3, 30.5)
	put(root, robot, "Robot")
	var rig := CameraRig.new()
	rig.target = robot
	rig.add_to_group("camera_rig", true)
	put(root, rig, "CameraRig")
	var arm := SpringArm3D.new()
	arm.spring_length = 4.6
	arm.margin = 0.2
	var ball := SphereShape3D.new()
	ball.radius = 0.25
	arm.shape = ball
	put(rig, arm, "Arm")
	var cam := Camera3D.new()
	cam.fov = 58.0
	cam.far = 400.0
	cam.current = true
	put(arm, cam, "Camera")
	robot.camera_rig = rig
	robot.water = water
	var wall := StaticBody3D.new()   # invisible edge of the level
	for i in 28:
		var a := TAU * i / 28.0
		var w := CollisionShape3D.new()
		var bx := BoxShape3D.new()
		bx.size = Vector3(11, 40, 1)
		w.shape = bx
		w.position = Vector3(cos(a) * 42.0, 10, sin(a) * 42.0 - 2.0)
		w.rotation.y = PI / 2.0 - a
		put(wall, w, "Wall%d" % i)
	put(root, wall, "Bounds")

	var hud := CanvasLayer.new()
	hud.set_script(load("res://scripts/hud.gd"))
	put(root, hud, "Hud")
	var hint := Label.new()
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	hint.anchor_left = 0.0; hint.anchor_right = 1.0; hint.offset_top = -110.0; hint.offset_bottom = -70.0
	hint.add_theme_font_size_override("font_size", 24)
	hint.modulate = Color(1, 1, 1, 0)
	put(hud, hint, "Hint")
	var marks := HBoxContainer.new()
	marks.alignment = BoxContainer.ALIGNMENT_CENTER
	marks.add_theme_constant_override("separation", 22)
	marks.anchor_right = 1.0; marks.offset_top = 34.0; marks.offset_bottom = 74.0
	put(hud, marks, "Marks")
	for i in 3:
		var m := Label.new()
		m.text = "◆"
		m.add_theme_font_size_override("font_size", 26)
		put(marks, m, "Mark%d" % i)
	hud.robot = robot
	save_scene(root, "res://scenes/main.tscn")


func _place(parent: Node, d: Array, y := NAN) -> Node3D:
	var n: Node3D = load("res://props/%s.tscn" % d[0]).instantiate()
	var h: float = y if not is_nan(y) else Land.height(d[1], d[2])
	n.position = Vector3(d[1], h + (d[5] if d.size() > 5 else 0.0), d[2])
	n.rotation.y = deg_to_rad(d[3])
	n.scale = Vector3.ONE * d[4]
	put(parent, n, "%s%d" % [str(d[0]).to_pascal_case(), parent.get_child_count()])
	return n
