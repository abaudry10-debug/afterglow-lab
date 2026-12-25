extends SceneTree
## Counts what each wave wakes up, for the numbers of the film.
##   godot --script res://tools/count.gd -- /folder/census.json      (not --headless: the plants would not be stored)
## census.json: for each source, the distance of every plant to that source, sorted: the edit reads how many are awake for a given radius.
const OF := {"shroom": 1, "coral": 1, "lily": 1, "flower": 2}


func _initialize() -> void:
	var g: Node = load("res://scenes/main.tscn").instantiate()
	root.add_child(g)
	for i in 5: await process_frame
	var plants: Array = [[], [], []]
	var stones := 0
	for m in g.get_node("Garden").find_children("*", "MultiMeshInstance3D", true, false):
		var id: String = m.multimesh.mesh.resource_path.get_file()
		var n: int = m.multimesh.instance_count
		if "rock" in id or "crystal" in id:
			stones += n
			continue
		var c: int = OF.get(id.get_slice("_", 0).get_basename(), 0)
		for k in n:
			var p: Vector3 = m.multimesh.get_instance_transform(k).origin
			plants[c].append(snappedf(Vector2(p.x, p.z).distance_to(Waves.origin[c]), 0.01))
	for c in 3: plants[c].sort()
	print("garden: ", plants[0].size() + plants[1].size() + plants[2].size(), " plants (forest ", plants[0].size(), ", water ", plants[1].size(), ", stone ", plants[2].size(), "), ", stones, " stones and crystals; trees: ", g.get_node("Trees").get_child_count(), "; ruins: ", g.get_node("Ruins").get_child_count(), "; pebbles: ", g.get_node("Pebbles").get_child_count())
	var out := OS.get_cmdline_user_args()
	if out.size() > 0:
		FileAccess.open(out[0], FileAccess.WRITE).store_string(JSON.stringify(plants))
	quit()
