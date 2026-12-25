@tool
class_name ScatterLayer
extends Resource
## One kind of plant or stone, and the rules that decide where it is allowed to grow.

@export var meshes: Array[Mesh] = []:
	set(v): meshes = v; emit_changed()
@export_range(0.0, 400.0) var density := 20.0:     ## per 100 m²
	set(v): density = v; emit_changed()
@export var size := Vector2(0.7, 1.2)
@export var height := Vector2(0.12, 6.0)            ## allowed ground height
@export_range(0.0, 1.0) var flatness := 0.75        ## minimum normal.y
@export var path_gap := 1.3                         ## metres kept clear along the paths
@export var clump_size := 9.0                       ## size of the patches, in metres
@export_range(0.0, 1.0) var clump := 0.5            ## 0 = everywhere, 1 = only the heart of the patches
@export var border := Vector2(0.0, 46.0)            ## distance from the centre of the valley
@export var sink := 0.0
@export var tilt := 0.15
@export var on_water := false
@export var shadows := false
@export var reflected := false
@export var see_from := 0.0                         ## visibility range, 0 = always
@export var salt := 1
