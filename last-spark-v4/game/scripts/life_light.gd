@tool
class_name LifeLight
extends OmniLight3D
## A light that wakes up when a wave passes over it.

@export_enum("Bloom", "Tide", "Ember", "Dawn") var channel := 0
@export var full_energy := 1.5
@export var asleep_energy := 0.0


func _process(_delta: float) -> void:
	var l := Waves.reach(channel, global_position)
	light_energy = lerpf(asleep_energy, full_energy, l) * (1.0 + 0.9 * sin(l * PI))
	visible = light_energy > 0.01
