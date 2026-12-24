class_name Takes
## Every shot of the film: where it starts, which keys are pressed, where the camera is.
## The robot is always driven by real input events; a "cam" list only replaces the player's camera.
##   start: robot x, z, facing      yaw/pitch: player camera
##   lit:   [bloom, tide, ember, dawn] wave radius at the start
##   keys:  [time, "tap"|"down"|"up", action]    [time, "goto", x, z, stop distance]
##   cam:   [time, x, y, z, look x, look y, look z, fov]

const ALL := {
	"playthrough": {"start": [0, 30.5, PI], "yaw": 0.0, "pitch": -0.10, "lit": [0, 0, 0, 0], "skip": 0.0, "length": 80.0, "chain": true,
		"keys": [[0.5, "goto", 0.3, 15.6, 0.4], [0.6, "tap", "interact"], [0.7, "goto", 3.0, 12.0, 0.5], [0.8, "goto", 8.5, 7.2, 0.8], [0.9, "goto", 13.6, 2.0, 0.8], [1.0, "goto", 15.6, -2.4, 0.5], [1.1, "tap", "interact"],
			[1.2, "goto", 13.6, 2.0, 0.8], [1.3, "goto", 8.5, 7.2, 0.8], [1.4, "goto", 2.6, 9.8, 0.8], [1.5, "goto", -9.0, 8.0, 0.8], [1.6, "goto", -14.5, 0.5, 0.8], [1.7, "goto", -17.4, -6.6, 0.4], [1.8, "tap", "interact"],
			[1.9, "goto", -14.5, 0.5, 0.8], [2.0, "goto", -9.0, 8.0, 0.8], [2.1, "goto", -0.8, 6.0, 0.8], [2.2, "goto", 0.0, 2.0, 0.8], [2.3, "goto", 0.0, -18.0, 0.6], [2.4, "goto", 0.0, -24.0, 0.8], [2.5, "tap", "jump"], [2.6, "goto", 0.0, -28.5, 0.8]]},
	# 0-3 s: the spark touches the crystal, the grove wakes up
	"hook": {"start": [0.25, 15.75, PI], "yaw": 0.0, "pitch": -0.10, "lit": [0, 0, 0, 0], "skip": 1.0, "length": 4.2,
		"keys": [[0.85, "tap", "interact"]],
		"cam": [[0.0, 1.25, 2.25, 19.3, -0.05, 2.35, 10.0, 50], [0.5, 1.30, 2.30, 19.35, -0.05, 2.5, 10.0, 50], [1.4, 1.5, 3.0, 20.2, 0.0, 4.2, 5.0, 56], [3.0, 1.2, 4.6, 21.6, 0.0, 6.3, -2.0, 62], [4.2, 0.9, 5.0, 21.9, 0.0, 6.8, -4.0, 62]]},
	# the well: played with the player's own camera
	"tide": {"start": [12.6, 2.9, 2.5], "yaw": -0.62, "pitch": -0.06, "distance": 4.9, "lit": [110, 0, 0, 0], "skip": 0.6, "length": 4.4, "chain": true,
		"keys": [[0.45, "goto", 15.45, -2.35, 0.45], [1.0, "tap", "interact"]]},
	# the sun disc
	"ember": {"start": [-14.4, 0.2, 3.6], "yaw": 0.45, "pitch": -0.05, "distance": 4.9, "lit": [110, 110, 0, 0], "skip": 0.6, "length": 4.4, "chain": true,
		"keys": [[0.45, "goto", -17.55, -6.2, 0.5], [1.0, "tap", "interact"]]},
	# the Heart opens
	"heart": {"start": [0.0, -5.0, PI, 0.05], "yaw": 0.0, "pitch": 0.1, "lit": [110, 110, 110, 0], "skip": 1.4, "length": 7.0,
		"setup": [["Heart", "awake_in", 0.6]],
		"keys": [[0.9, "goto", 0.0, -14.5, 0.4]],
		"cam": [[0.0, 0.9, 1.5, -0.6, 0.0, 5.2, -20.0, 58], [1.6, 0.8, 1.9, -3.5, 0.0, 9.0, -30.0, 62], [3.0, 0.0, 4.0, -2.0, 0.0, 10.5, -30.0, 66], [7.0, -6.0, 13.0, 20.0, 0.0, 9.5, -30.0, 62]]},
}
