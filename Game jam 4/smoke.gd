extends SceneTree

var failures := 0

func _initialize() -> void:
	call_deferred("run")

func check(ok: bool, detail: String) -> void:
	if not ok:
		push_error(detail)
		failures += 1

func press(main: Node, key: Key) -> void:
	var event := InputEventKey.new()
	event.keycode = key
	event.pressed = true
	main._unhandled_key_input(event)

func run() -> void:
	seed(2134)
	var main := preload("res://main.tscn").instantiate()
	root.add_child(main)
	main.set_process(false)
	press(main,KEY_SPACE)
	press(main,KEY_SPACE)
	press(main,KEY_SPACE)
	check(main.phase == "play","打卡流程")
	var game = main.game
	main._process(3.0)
	check(game.jobs.size() == 2,"首波派工")
	for kind in ["pc","cabinet","phone"]:
		game.add_job(kind)
		var p: Vector2 = main.office.SITES[kind][0]
		main.office.actor.position = Vector3(p.x,0,p.y)
		press(main,KEY_SPACE)
		check(game.active >= 0,"工作站未啟動：" + kind)
		var target := 0.9 if kind == "pc" else 0.5
		main._process(target / game.JOBS[kind][4] / (1 + game.JOBS[kind][5]*game.difficulty))
		press(main,KEY_SPACE)
	check(game.completed == 3 and game.combo == 3,"三個工作站及換種類連擊")
	check(game.kpi >= 40,"工作 KPI")
	main.office.actor.position = Vector3(-7,0,-2)
	press(main,KEY_SPACE)
	check(game.passed == 1,"同事交接")
	main.office.actor.position = Vector3(7,0,0)
	var held := InputEventKey.new()
	held.keycode = KEY_SPACE
	held.physical_keycode = KEY_SPACE
	held.pressed = true
	Input.parse_input_event(held)
	Input.flush_buffered_events()
	for i in 7500:
		if main.phase == "end": break
		main._process(1.0/60)
	check(game.result == "下班結算" and main.phase == "end","飲水及全天結算")
	held = held.duplicate()
	held.pressed = false
	Input.parse_input_event(held)
	Input.flush_buffered_events()
	press(main,KEY_SPACE)
	check(main.phase == "intro" and main.game.kpi == 0,"重新打卡")
	press(main,KEY_SPACE)
	press(main,KEY_SPACE)
	press(main,KEY_SPACE)
	for i in 7500:
		if main.phase == "end": break
		main._process(1.0/60)
	check(main.game.result == "送醫休養","體力耗盡")
	print("Godot office smoke: ", failures, " failures")
	main.music.stop()
	main.effects.stop()
	await create_timer(0.2).timeout
	main.queue_free()
	await process_frame
	await process_frame
	quit(1 if failures else 0)
