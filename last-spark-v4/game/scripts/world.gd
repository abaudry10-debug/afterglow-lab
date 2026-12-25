extends Node
## Progression: three sources, then the Heart. Everything else listens.

signal source_lit(channel: int)
signal energy_arrived(channel: int)
signal finished
signal slept(time: float)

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


## The way back: the four waves return to where they came from, and the valley can be woken up again.
func sleep(time := 1.7) -> void:
	for c in 4:
		lit[c] = false
		_speed[c] = 0.0
		var from := minf(Waves.radius[c], 62.0)
		create_tween().tween_method(func(k: float) -> void: Waves.set_radius(c, from * k), 1.0, 0.0, time).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	slept.emit(time)


## Called at the exact moment the spark touches a source (or when the Heart opens).
func awaken(channel: int) -> void:
	if lit[channel]:
		return
	lit[channel] = true
	_speed[channel] = Waves.START[channel]
	Waves.set_radius(channel, 0.6)
	source_lit.emit(channel)


func _process(delta: float) -> void:
	for c in 4:
		if lit[c] and Waves.radius[c] < Waves.FULL:
			_speed[c] += delta * Waves.BOOST[c]
			Waves.set_radius(c, minf(Waves.FULL, Waves.radius[c] + _speed[c] * delta))
