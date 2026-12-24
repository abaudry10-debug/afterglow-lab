extends SceneTree
## Counts the plants of the garden, for the label of the film.   godot --headless --script res://tools/count.gd
func _initialize() -> void:
	var g: Node = load("res://scenes/main.tscn").instantiate()
	root.add_child(g)
	for i in 5: await process_frame
	var n := 0
	var stones := 0
	for m in g.get_node("Garden").find_children("*", "MultiMeshInstance3D", true, false):
		var id: String = m.multimesh.mesh.resource_path
		if "rock" in id or "crystal" in id: stones += m.multimesh.instance_count
		else: n += m.multimesh.instance_count
	print("garden: ", n, " plants, ", stones, " stones and crystals; trees: ", g.get_node("Trees").get_child_count(), "; ruins: ", g.get_node("Ruins").get_child_count())
	quit()
