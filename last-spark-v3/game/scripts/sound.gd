extends Node
## Small sound bank: res://audio/<name>.wav (made by video/game_audio.py), played at a position; the ambience gains a layer per source.

const VOLUME := {"step": -20.0, "splash": -16.0, "jump": -14.0, "charge": -8.0, "ring": -4.0}
var _bank := {}
var _layers: Array[AudioStreamPlayer] = []


func _ready() -> void:
	for f in ["step", "splash", "jump", "charge", "bloom", "tide", "ember", "ring", "heart"]:
		if ResourceLoader.exists("res://audio/%s.wav" % f):
			_bank[f] = load("res://audio/%s.wav" % f)
	for i in 5:
		var path := "res://audio/layer_%d.ogg" % i
		if ResourceLoader.exists(path):
			var p := AudioStreamPlayer.new()
			p.stream = load(path)
			p.stream.loop = true
			p.volume_db = -60.0
			add_child(p)
			p.play()
			_layers.append(p)
	World.source_lit.connect(func(c: int) -> void: _fade(c + 1))
	_fade(0)


func _fade(i: int) -> void:
	if i < _layers.size():
		create_tween().tween_property(_layers[i], "volume_db", -10.0, 2.5).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_EXPO)


func play(id: String, at: Vector3) -> void:
	if not _bank.has(id):
		return
	var p := AudioStreamPlayer3D.new()
	p.stream = _bank[id]
	p.volume_db = VOLUME.get(id, 0.0)
	p.unit_size = 14.0
	p.pitch_scale = randf_range(0.92, 1.08) if id in ["step", "splash", "jump"] else 1.0
	add_child(p)
	p.global_position = at
	p.play()
	p.finished.connect(p.queue_free)
