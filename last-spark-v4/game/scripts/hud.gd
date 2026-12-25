extends CanvasLayer
## Three marks, one hint. Nothing else.

@export var robot: Robot
@onready var hint: Label = $Hint
@onready var marks: HBoxContainer = $Marks
var _moved := 0.0


func _ready() -> void:
	visible = not Director.filming


func _process(delta: float) -> void:
	_moved += Vector2(robot.velocity.x, robot.velocity.z).length() * delta
	var text := ""
	if robot.target and not robot.busy:
		text = "E   give a spark"
	elif _moved < 6.0:
		text = "WASD  move     MOUSE  look     SPACE  jump"
	elif World.sources_lit() == 0:
		text = "Three sources are asleep. Find them."
	elif World.lit[3] and Waves.radius[3] >= Waves.FULL:
		text = "R   let the world sleep again"
	if World.lit[3] and Waves.radius[3] >= Waves.FULL and Input.is_action_just_pressed("sleep"):
		World.sleep()
	if text != "":
		hint.text = text
	hint.modulate.a = move_toward(hint.modulate.a, 0.0 if text == "" else 0.85, delta * 3.0)
	for i in 3:
		var m: Label = marks.get_child(i)
		m.modulate = m.modulate.lerp(Waves.COLORS[i] if World.lit[i] else Color(1, 1, 1, 0.22), 1.0 - exp(-4.0 * delta))
