@tool
class_name WavePreview
extends Node
## Editor only: drag a slider in the Inspector and the wave crosses the valley in the viewport.
## These are the same four numbers that the game moves when a source wakes up.

@export_range(0.0, 110.0, 0.1, "suffix:m") var forest := 0.0:
	set(v): forest = v; _push(0, v)
@export_range(0.0, 110.0, 0.1, "suffix:m") var water := 0.0:
	set(v): water = v; _push(1, v)
@export_range(0.0, 110.0, 0.1, "suffix:m") var stone := 0.0:
	set(v): stone = v; _push(2, v)
@export_range(0.0, 110.0, 0.1, "suffix:m") var dawn := 0.0:
	set(v): dawn = v; _push(3, v)


func _push(channel: int, r: float) -> void:
	if Engine.is_editor_hint():
		Waves.set_radius(channel, r)
