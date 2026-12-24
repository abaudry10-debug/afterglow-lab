@tool
class_name WavePreview
extends Node
## Editor only: drag a slider and the wave crosses the valley in the viewport.

@export_range(0.0, 110.0, 0.1) var bloom := 0.0:
	set(v): bloom = v; _push(0, v)
@export_range(0.0, 110.0, 0.1) var tide := 0.0:
	set(v): tide = v; _push(1, v)
@export_range(0.0, 110.0, 0.1) var ember := 0.0:
	set(v): ember = v; _push(2, v)
@export_range(0.0, 110.0, 0.1) var dawn := 0.0:
	set(v): dawn = v; _push(3, v)


func _push(channel: int, r: float) -> void:
	if Engine.is_editor_hint():
		Waves.set_radius(channel, r)
