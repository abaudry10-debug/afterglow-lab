extends Node
## Progression: three sources, then the Heart. Everything else listens.

signal source_lit(channel: int)
signal energy_arrived(channel: int)
signal finished

var lit: Array[bool] = [false, false, false, false]
var _speed: Array[float] = [0.0, 0.0, 0.0, 0.0]


func _ready() -> void:
	reset()


func reset() -> void:
	for c in 4:
		lit[c] = false
		_speed[c] = 0.0
		Waves.set_radius(c, 0.0)


func sources_lit() -> int:
	return int(lit[0]) + int(lit[1]) + int(lit[2])


## Called at the exact moment the spark touches a source (or when the Heart opens).
func awaken(channel: int) -> void:
	if lit[channel]:
		return
	lit[channel] = true
	_speed[channel] = 11.0
	Waves.set_radius(channel, 0.6)
	source_lit.emit(channel)


func _process(delta: float) -> void:
	for c in 4:
		if lit[c] and Waves.radius[c] < Waves.FULL:
			_speed[c] += delta * 13.0
			Waves.set_radius(c, minf(Waves.FULL, Waves.radius[c] + _speed[c] * delta))
