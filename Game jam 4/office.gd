extends Node3D

const SITES := {
	"pc": [Vector2(-4, -2), "你的電腦"], "cabinet": [Vector2(1.5,-3.1), "檔案櫃"],
	"phone": [Vector2(4,3), "電話"], "cooler": [Vector2(7,0), "飲水機"],
	"coffee": [Vector2(8,2.8), "咖啡機"], "aming": [Vector2(-7,-2), "阿明"],
	"mei": [Vector2(-1,-2), "小美"], "chen": [Vector2(-5.8,2.8), "小陳"]
}
const ICONS := {"pc":"computer", "cabinet":"cabinet", "phone":"phone"}
var actor: Node3D
var animator: AnimationPlayer
var walls: Array[Rect2] = []
var clock_label: Label3D
var desk_labels := {}
var motion := Vector2.ZERO

func box(pos: Vector3, dimensions: Vector3, color: String) -> MeshInstance3D:
	var part := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size = dimensions
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(color).darkened(0.28)
	mat.metallic_specular = 0.05
	shape.material = mat
	part.mesh = shape
	add_child(part)
	part.position = pos
	return part

func lettering(words: String, pos: Vector3, size_px: float) -> Label3D:
	var label := Label3D.new()
	label.text = words
	label.font_size = 48
	label.outline_size = 9
	label.pixel_size = size_px
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	add_child(label)
	label.position = pos
	return label

func bounds(root: Node3D, node: Node, current: AABB) -> AABB:
	if node is MeshInstance3D:
		var local: Transform3D = root.global_transform.affine_inverse() * node.global_transform
		var mesh: Mesh = node.mesh
		if node.skin != null and DisplayServer.get_name() != "headless":
			var posed: ArrayMesh = node.bake_mesh_from_current_skeleton_pose()
			if posed: mesh = posed
		var b: AABB = local * mesh.get_aabb()
		current = current.merge(b) if current.has_volume() else b
	for child in node.get_children(): current = bounds(root, child, current)
	return current

func model(file: String, at: Vector3, height: float) -> Node3D:
	var anchor := Node3D.new()
	add_child(anchor)
	anchor.position = at
	var obj: Node3D = load("res://assets/models/%s.glb" % file).instantiate()
	anchor.add_child(obj)
	var b := bounds(anchor, obj, AABB())
	var factor := height / maxf(b.size.y, 0.001)
	obj.scale *= factor
	obj.position -= Vector3(b.get_center().x, b.position.y, b.get_center().z) * factor
	var animation := anchor.find_child("*AnimationPlayer*",true,false) as AnimationPlayer
	if animation and animation.has_animation("Breathing_Idle"):
		animation.get_animation("Breathing_Idle").loop_mode = Animation.LOOP_LINEAR
		animation.play("Breathing_Idle")
	return anchor

func desk(x: float, z: float, computer := true) -> void:
	box(Vector3(x,0.87,z), Vector3(2.25,0.13,1.05), "d59964")
	for side in [-0.88,0.88]:
		box(Vector3(x+side,0.42,z), Vector3(0.14,0.84,0.9), "365967")
	if computer: model("CreamCRT_v1",Vector3(x,0.94,z),0.83)
	walls.append(Rect2(x-1.29,z-0.71,2.58,1.42))

func _ready() -> void:
	var camera := Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 13.8
	add_child(camera)
	camera.position = Vector3(0,16,12)
	camera.look_at(Vector3(0,0.4,0))
	camera.current = true
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#192738")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#fff0dc")
	env.ambient_light_energy = 0.28
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	var light := DirectionalLight3D.new()
	add_child(light)
	light.rotation_degrees = Vector3(-58,-30,0)
	light.shadow_enabled = true
	light.light_energy = 0.24
	box(Vector3(0,-0.22,0), Vector3(20.4,0.38,11), "365967")
	for x in 10:
		for z in 6:
			box(Vector3(-9+x*2,-0.035,-4.5+z*1.8),Vector3(1.99,0.06,1.79), "e6d9bc" if (x+z)%2 else "f0e4cb")
	box(Vector3(0,1,-5.45),Vector3(20.4,2.1,0.16),"6d9ca0")
	for x in [-8,-5.2,-2.4,0.4]:
		box(Vector3(x,1.25,-5.31),Vector3(2.55,1.25,0.14),"c8eff3")
		box(Vector3(x,1.25,-5.21),Vector3(0.06,1.25,0.08),"619096")
	box(Vector3(0,0.004,0.38),Vector3(18.9,0.02,1.32),"a0b7ab")
	for end in [-1,1]:
		box(Vector3(end*9.91,0.2,0),Vector3(0.18,0.44,10.8),"729594")
	desk(-7,-3.35)
	desk(-4,-3.35)
	desk(-1,-3.35)
	desk(-5.8,1.5)
	desk(-3.0,1.5,false)
	box(Vector3(-3.0,1.2,1.5),Vector3(1.05,0.48,0.62),"546570")
	box(Vector3(-3.0,1.47,1.5),Vector3(0.84,0.07,0.48),"d7dfce")
	desk(4,1.65,false)
	box(Vector3(4,1.07,1.65),Vector3(0.6,0.28,0.45),"316353")
	box(Vector3(4,1.25,1.65),Vector3(0.72,0.14,0.2),"1f393d")
	desk(6,-3.8,false)
	model("office_boss", Vector3(6,0,-2.65),1.74)
	for row in 3:
		box(Vector3(1.5,row*0.5+0.26,-4.36),Vector3(1.5,0.47,0.82),"66969a")
		box(Vector3(1.5,row*0.5+0.26,-3.92),Vector3(0.4,0.08,0.08),"ffe6b4")
	walls.append(Rect2(0.57,-4.96,1.86,1.24))
	for key in ["cooler","coffee"]:
		var p: Vector2 = SITES[key][0] - Vector2(0,0.95)
		box(Vector3(p.x,0.52,p.y),Vector3(0.8,1.04,0.74),"e9e5d4")
		box(Vector3(p.x,1.32,p.y),Vector3(0.62,0.63,0.61),"61acc1" if key=="cooler" else "835b46")
		walls.append(Rect2(p-Vector2(0.55,0.54),Vector2(1.1,1.08)))
	for pair in [["aming","it_mixamo"],["mei","admin_mixamo"],["chen","rookie_mixamo"]]:
		var p: Vector2 = SITES[pair[0]][0]
		model(pair[1],Vector3(p.x-0.62,0,p.y),1.48)
	for key in SITES:
		var p: Vector2 = SITES[key][0]
		if ICONS.has(key):
			var sprite := Sprite3D.new()
			sprite.texture = load("res://assets/ui/icon-%s.svg" % ICONS[key])
			sprite.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			sprite.pixel_size = 0.64 / sprite.texture.get_width()
			add_child(sprite)
			sprite.position = Vector3(p.x,1.82,p.y)
		else: desk_labels[key] = lettering(SITES[key][1],Vector3(p.x,1.9,p.y),0.0065)
	clock_label = lettering("TOO MUCH",Vector3(3.6,1.46,-5.21),0.006)
	actor = model("office_boy_anim",Vector3(0,0,0.5),1.58)
	animator = actor.find_child("*AnimationPlayer*",true,false) as AnimationPlayer
	animate(false)

func animate(moving: bool) -> void:
	if not animator: return
	for clip in animator.get_animation_list():
		if ("run" if moving else "idle") in clip.to_lower():
			if animator.current_animation != clip:
				animator.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
				animator.play(clip,0.12)
			return

func sync_desks(room: RefCounted) -> void:
	for key in room.DESKS:
		desk_labels[key].text = room.occupant(key).get("name",SITES[key][1])

func walk(direction: Vector2, distance: float) -> void:
	var pos := Vector2(actor.position.x,actor.position.z)
	for step in [Vector2(direction.x,0),Vector2(0,direction.y)]:
		var dest: Vector2 = (pos + step * distance).clamp(Vector2(-9.5,-4.75),Vector2(9.5,5))
		if not walls.any(func(rect: Rect2): return rect.has_point(dest)): pos = dest
	actor.position = Vector3(pos.x,0,pos.y)
	if direction.length_squared() > 0: actor.rotation.y = atan2(direction.x,direction.y)
	animate(direction.length_squared() > 0)

func nearby() -> String:
	var point := Vector2(actor.position.x,actor.position.z)
	var nearest := 1.14
	var key := ""
	for site in SITES:
		var distance := point.distance_to(SITES[site][0])
		if distance < nearest:
			nearest = distance
			key = site
	return key
