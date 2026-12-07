extends SceneTree

var app: Node
var sent := false
var ready_sent := false
var deadline := 0

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	app = preload("res://main.tscn").instantiate()
	root.add_child(app)
	app.join_room(OS.get_environment("OFFICE_WS"),"interop","Godot QA")
	deadline = Time.get_ticks_msec() + 60000
	while Time.get_ticks_msec() < deadline:
		await process_frame
		if app.phase == "join": break
		if app.phase == "lobby" and not ready_sent and app.room.players.size() == 2:
			if app.room.me().host:
				if app.room.players.any(func(p): return p.lobby):
					ready_sent = app.room.send("start")
			else: ready_sent = app.room.send("lobbyReady",{"on":true})
		if app.phase == "rolled": app.ready_for_day()
		if app.phase != "play": continue
		if not sent:
			for desk in app.room.DESKS:
				var target: Dictionary = app.room.occupant(desk)
				if target.get("name") != "Web QA": continue
				var p: Vector2 = app.office.SITES[desk][0]
				app.office.actor.position = Vector3(p.x,0,p.y)
				app.game.add_job("pc")
				app.game.selected = app.game.jobs.size()-1
				app.game.tickets = 1
				app.work()
				sent = app.game.passed == 1 and app.game.tickets == 0
		if not app.incoming.is_empty() and app.flight >= 0.8:
			app.work()
		for job in app.game.jobs:
			if job.kind == "phone" and job.get("locked",false) and job.urgent and app.game.bounced == 1:
				print("INTEROP PASS: desk pass, timed bounce, locked inbound call")
				app.room.leave()
				app.queue_free()
				await process_frame
				quit(0)
				return
	push_error("Interop failed in phase %s: %s" % [app.phase,app.room_error])
	quit(1)
