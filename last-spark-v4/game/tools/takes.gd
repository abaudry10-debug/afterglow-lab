class_name Takes
## Every shot of the film: where it starts, which keys are pressed, where the camera is.
## The robot is always driven by real input events; a "cam" list only replaces the player's camera.
##   start: robot x, z, facing      yaw/pitch: player camera
##   lit:   [bloom, tide, ember, dawn] wave radius at the start
##   keys:  [time, "tap"|"down"|"up", action]    [time, "goto", x, z, stop distance]
##   events: [time, node, property or method, value]     track: {name: [node, x, y, z]} points whose place on screen is written down
##   lines: lines of the water shader that --lines=N switches on one by one
##   tune:  [resource, property, [time, value…]…] a setting of a material that changes during the shot (written down in track.json)
##   speed: how fast each wave is already growing at the start
##   cam:   [time, x, y, z, look x, look y, look z, fov]

const ALL := {
	"playthrough": {"start": [0, 30.5, PI], "yaw": 0.0, "pitch": -0.10, "lit": [0, 0, 0, 0], "skip": 0.0, "length": 80.0, "chain": true,
		"keys": [[0.5, "goto", 0.3, 15.6, 0.4], [0.6, "tap", "interact"], [0.7, "goto", 3.0, 12.0, 0.5], [0.8, "goto", 8.5, 7.2, 0.8], [0.9, "goto", 13.6, 2.0, 0.8], [1.0, "goto", 15.6, -2.4, 0.5], [1.1, "tap", "interact"],
			[1.2, "goto", 13.6, 2.0, 0.8], [1.3, "goto", 8.5, 7.2, 0.8], [1.4, "goto", 2.6, 9.8, 0.8], [1.5, "goto", -9.0, 8.0, 0.8], [1.6, "goto", -14.5, 0.5, 0.8], [1.7, "goto", -17.4, -6.6, 0.4], [1.8, "tap", "interact"],
			[1.9, "goto", -14.5, 0.5, 0.8], [2.0, "goto", -9.0, 8.0, 0.8], [2.1, "goto", -0.8, 6.0, 0.8], [2.2, "goto", 0.0, 2.0, 0.8], [2.3, "goto", 0.0, -18.0, 0.6], [2.4, "goto", 0.0, -24.0, 0.8], [2.5, "tap", "jump"], [2.6, "goto", 0.0, -28.5, 0.8]]},
	# test: the world falls asleep again (R), then a second game starts
	"replay": {"start": [0.3, 15.6, PI], "yaw": 0.0, "pitch": -0.10, "lit": [110, 110, 110, 110], "skip": 0.0, "length": 9.0, "keys": [[1.0, "tap", "sleep"], [5.0, "tap", "interact"]]},
	# 0-5.5 s: the spark in its hands, then the crystal: the forest opens
	"bloom": {"start": [0.25, 15.75, 0.0], "yaw": 0.0, "pitch": -0.10, "lit": [0, 0, 0, 0], "skip": 1.5, "length": 5.6,
		"setup": [["Robot", "patient", true]], "events": [[1.25, "Robot", "patient", false]],
		"keys": [[2.88, "tap", "interact"]], "track": {"crystal": ["Sources/SourceBloom", 0, 2.4, 0], "hands": ["Robot", 0, 0.6, 0.5], "tree": ["", -4.4, 5.0, 8.2], "heart": ["Heart", 0, 14, 0]},
		"cam": [[0.0, 0.85, 1.95, 20.2, 0.14, 1.95, 13.0, 47], [1.35, 0.55, 1.85, 19.3, 0.12, 2.0, 13.0, 47], [2.0, 0.7, 2.3, 20.3, 0.0, 2.6, 10.0, 54], [3.2, 0.7, 3.2, 21.6, -0.1, 3.9, 3.0, 66], [5.7, 1.3, 5.5, 22.8, 0.0, 3.3, 2.0, 68]]},
	# the well: the water starts to move
	"tide": {"start": [21.6, 2.0, -2.4], "yaw": 0.6, "pitch": 0.03, "lit": [110, 0, 0, 0], "skip": 0.8, "length": 4.9, "chain": true,
		"lines": ["color = mix", "swell = mix", "light = glow"],
		"keys": [[0.5, "goto", 18.7, -2.35, 0.35], [2.0, "tap", "interact"]], "track": {"well": ["Sources/SourceTide", 0, 2.2, 0], "heart": ["Heart", 0, 14, 0]},
		"cam": [[0.0, 21.6, 1.9, 0.9, 14.0, 2.6, -10.0, 60], [1.6, 21.2, 2.2, 0.9, 13.0, 2.6, -12.0, 62], [2.6, 21.0, 2.9, 0.9, 11.0, 2.5, -13.0, 64], [5.0, 20.3, 5.3, 2.3, 9.8, 1.1, -14.0, 67]]},
	# the lagoon, line after line: the same moment with 0, 1, 2 or 3 lines of the water shader switched on (--lines)
	"lagoon": {"start": [6.9, -12.6, 0.5], "yaw": 0.6, "pitch": 0.0, "lit": [110, 110, 0, 0], "skip": 1.0, "length": 5.0, "chain": true,
		"lines": ["color = mix", "swell = mix", "light = glow"],
		"keys": [[1.1, "goto", 8.0, -9.8, 0.3], [2.6, "goto", 7.0, -8.4, 0.3], [4.0, "goto", 8.3, -7.6, 0.3]], "track": {"water": ["", 7.4, -0.05, -8.6]},
		"cam": [[0.0, 12.9, 4.9, -2.9, 0.9, -2.7, -13.0, 64], [2.5, 12.4, 5.2, -3.4, 0.4, -2.9, -13.0, 63], [5.0, 11.8, 5.5, -3.9, -0.1, -3.0, -13.2, 62]]},
	# the sun disc: the stones and the light of the valley
	"ember": {"start": [-23.6, -2.6, 2.2], "yaw": -0.6, "pitch": 0.04, "lit": [110, 110, 0, 0], "skip": 0.8, "length": 4.45, "chain": true,
		"tune": [["res://materials/stone.tres", "shader_parameter/inlay_color",   # black, gold when the spark lands, then two other colors and gold again
			[0.0, 0.0, 0.0, 0.0], [1.87, 0.0, 0.0, 0.0], [2.30, 1.0, 0.55, 0.14], [2.87, 1.0, 0.55, 0.14], [2.97, 1.0, 0.10, 0.45], [3.37, 1.0, 0.10, 0.45], [3.47, 0.10, 0.85, 1.0], [3.87, 0.10, 0.85, 1.0], [3.99, 1.0, 0.55, 0.14]]],
		"keys": [[0.5, "goto", -20.9, -6.4, 0.35], [2.0, "tap", "interact"]], "track": {"disc": ["Sources/SourceEmber", 0, 2.4, 0], "heart": ["Heart", 0, 14, 0]},
		"cam": [[0.0, -24.0, 3.3, -3.2, -15.0, 4.2, -13.0, 58], [1.6, -23.6, 3.5, -3.0, -14.5, 4.2, -14.0, 60], [2.5, -23.2, 3.9, -3.0, -14.0, 4.2, -14.5, 62], [4.6, -24.6, 5.3, -1.9, -13.6, 3.3, -14.5, 66]]},
	# the third ring lights up, the Heart trembles and opens
	"heart": {"start": [0.0, -13.6, PI, 0.05], "yaw": 0.0, "pitch": 0.1, "lit": [110, 110, 44, 0], "speed": [0, 0, 34, 0], "skip": 1.0, "length": 4.1,
		"events": [[1.3, "Heart", "_on_energy", 2]], "keys": [[0.6, "goto", 0.0, -16.6, 0.3]], "track": {"heart": ["Heart", 0, 14, 0]},
		"cam": [[0.0, 0.8, 0.9, -11.6, 0.0, 5.2, -24.0, 62], [2.4, 0.8, 0.9, -13.2, 0.0, 6.4, -27.0, 66], [2.8, 0.8, 0.9, -13.0, 0.0, 6.2, -27.0, 70], [4.5, 0.7, 1.2, -11.6, 0.0, 6.0, -27.0, 74]]},
	# dawn over the whole valley, back to the robot, and the world falls asleep again
	"dawn": {"start": [0.25, 15.75, 0.0], "yaw": 0.0, "pitch": -0.10, "lit": [110, 110, 110, 13], "speed": [0, 0, 0, 21], "skip": 0.5, "length": 6.6,
		"setup": [["Robot", "patient", true], ["Robot", "cheer", 1.0]], "events": [[4.6, "World", "sleep", 1.5], [6.75, "Robot", "patient", false]], "keys": [], "track": {"giant": ["Giant", 0, 6, 0]},
		"cam": [[0.0, -1.0, 15.0, 37.0, 2.0, 6.0, -24.0, 60], [1.7, -0.4, 11.5, 32.5, 1.6, 6.0, -24.0, 58], [2.7, 0.4, 4.3, 25.0, 0.6, 4.0, -4.0, 54], [3.5, 0.75, 2.4, 21.0, 0.16, 2.2, 10.0, 50], [4.4, 0.85, 1.95, 20.2, 0.14, 1.95, 13.0, 47], [6.7, 0.85, 1.95, 20.2, 0.14, 1.95, 13.0, 47]]},
}
