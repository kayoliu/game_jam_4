extends Node

const Shift := preload("res://shift.gd")
const Office := preload("res://office.gd")
const BUFFS := ["speed","stress","stamina","pass"]
const BUFF_NAMES := {"speed":"腳步加快", "stress":"抗壓提升", "stamina":"體力提升", "pass":"甩鍋券"}
var game := Shift.new()
var office := Office.new()
var phase := "intro"
var roll: Array = []
var hud := Control.new()
var panel := PanelContainer.new()
var content := VBoxContainer.new()
var header := Label.new()
var cards := HBoxContainer.new()
var hint := Label.new()
var feedback := Label.new()
var meter := Control.new()
var effects := AudioStreamPlayer.new()
var music := AudioStreamPlayer.new()
var notice_until := 0.0
var last_cards := ""
var pending_roll := 0.0
var slot_icons: Array[TextureRect] = []
var room := preload("res://room.gd").new()
var server_url := "ws://127.0.0.1:5180/ws"
var room_name := "1"
var player_name := ""
var room_error := ""
var pass_available := 0.0
var status_clock := 0.0
var incoming: Array[Dictionary] = []
var flight := 0.0
const FLIGHT_SECONDS := 1.2
const BOUNCE_START := 0.69
const BOUNCE_END := 0.95

func style(bg: Color, border: Color) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(2)
	s.set_corner_radius_all(12)
	s.content_margin_left = 16
	s.content_margin_right = 16
	s.content_margin_top = 8
	s.content_margin_bottom = 8
	return s

func place(item: Control, pos: Vector2, extent: Vector2) -> void:
	hud.add_child(item)
	item.position = pos
	item.size = extent

func label_style(item: Label, size_px: int, tint := Color("#fff0cf")) -> void:
	item.add_theme_font_size_override("font_size",size_px)
	item.add_theme_color_override("font_color",tint)
	item.add_theme_color_override("font_outline_color",Color("#28171c"))
	item.add_theme_constant_override("outline_size",5)

func _ready() -> void:
	room.message.connect(on_room_message)
	room.failed.connect(on_room_error)
	add_child(office)
	var layer := CanvasLayer.new()
	add_child(layer)
	layer.add_child(hud)
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var bar := Panel.new()
	bar.add_theme_stylebox_override("panel",style(Color("#29202deb"),Color("#ffc52f")))
	place(bar,Vector2(16,12),Vector2(1344,62))
	place(header,Vector2(38,20),Vector2(1300,46))
	label_style(header,24)
	place(cards,Vector2(24,83),Vector2(0,54))
	place(feedback,Vector2(25,145),Vector2(900,44))
	label_style(feedback,25,Color("#ffc52f"))
	place(hint,Vector2(22,710),Vector2(1332,50))
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label_style(hint,22)
	place(meter,Vector2(475,652),Vector2(426,48))
	meter.draw.connect(draw_meter)
	place(panel,Vector2(348,200),Vector2(680,310))
	panel.add_theme_stylebox_override("panel",style(Color("#2b202bf7"),Color("#ffc52f")))
	panel.add_child(content)
	content.alignment = BoxContainer.ALIGNMENT_CENTER
	content.add_theme_constant_override("separation",12)
	add_child(effects)
	add_child(music)
	music.stream = preload("res://assets/audio/bgm_work.mp3")
	music.volume_db = -17
	music.finished.connect(func(): if phase == "play": music.play())
	menu()

func line(words: String, px: int) -> void:
	var lbl := Label.new()
	lbl.text = words
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label_style(lbl,px)
	content.add_child(lbl)

func button(words: String, action: Callable) -> void:
	var btn := Button.new()
	btn.text = words
	btn.focus_mode = Control.FOCUS_NONE
	btn.add_theme_font_size_override("font_size",22)
	btn.add_theme_color_override("font_color",Color("#28171c"))
	btn.add_theme_stylebox_override("normal",style(Color("#ffc52f"),Color("#28171c")))
	btn.add_theme_stylebox_override("hover",style(Color("#ffdf76"),Color("#28171c")))
	btn.pressed.connect(action)
	content.add_child(btn)

func menu() -> void:
	for child in content.get_children():
		content.remove_child(child)
		child.queue_free()
	slot_icons.clear()
	panel.visible = phase != "play"
	header.text = "TOO MUCH     /     試用期辦公室"
	hint.text = ""
	meter.hide()
	match phase:
		"intro":
			line("TOO MUCH",48)
			line("社畜的一天　／　試用期・週一",26)
			line("09:00 — 18:00　完成工作賺 KPI，體力歸零就送醫。",18)
			button("抽今日加成　[空白鍵]",spin)
			button("多人房間",show_join)
		"join":
			line("加入多人房間",28)
			var address := field("WebSocket 伺服器",server_url)
			var number := field("房號",room_name)
			var player := field("玩家名稱（可留白）",player_name)
			if room_error != "": line(room_error,16)
			button("加入",func(): join_room(address.text,number.text,player.text))
			button("返回",restart)
		"lobby":
			line("房間　%s" % room_name,28)
			var local := room.me()
			if local.is_empty(): line("連線中…",20)
			else:
				var names: PackedStringArray = []
				var all_ready := true
				for p in room.players:
					names.append("%s（%s）"%[p.name,"房主" if p.host else "已準備" if p.lobby or p.bot else "未準備"])
					if not p.host and not p.bot and not p.lobby: all_ready = false
				line("　".join(names),18)
				if local.host:
					if all_ready: button("一起進辦公室",func(): room.send("start"))
					else: line("等待其他玩家準備",18)
				else: button("取消準備" if local.lobby else "準備好了",func(): room.send("lobbyReady",{"on":not local.lobby}))
			button("離開房間",restart)
		"waiting":
			line("已打卡，等待其他玩家",26)
			button("離開房間",restart)
		"rolling","rolled":
			line("上班前拉霸",32)
			var row := HBoxContainer.new()
			row.alignment = BoxContainer.ALIGNMENT_CENTER
			content.add_child(row)
			for symbol in roll:
				var icon := TextureRect.new()
				icon.custom_minimum_size = Vector2(88,88)
				icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
				icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				icon.texture = load("res://assets/ui/reward-%s-v2.png" % symbol)
				row.add_child(icon)
				slot_icons.append(icon)
			if phase == "rolled":
				line("　／　".join(roll.map(func(key): return BUFF_NAMES[key])),22)
				button("打卡上班　[空白鍵]",ready_for_day)
			else: button("停輪　[空白鍵]",stop_roll)
		"end":
			line(game.result,40)
			line("今日業績　%d KPI" % game.kpi,29)
			line("完成 %d 件　／　轉交 %d 件　／　逾期 %d 件" % [game.completed,game.passed,game.expired],20)
			button("再玩一天　[空白鍵]",restart)

func spin() -> void:
	phase = "rolling"
	roll = [BUFFS.pick_random(),BUFFS.pick_random(),BUFFS.pick_random()]
	pending_roll = 0
	menu()

func field(placeholder: String, value: String) -> LineEdit:
	var edit := LineEdit.new()
	edit.placeholder_text = placeholder
	edit.text = value
	content.add_child(edit)
	return edit

func show_join() -> void:
	room_error = ""
	phase = "join"
	menu()

func _exit_tree() -> void:
	room.leave()

func join_room(address: String, number: String, player: String) -> void:
	server_url = address.strip_edges()
	room_name = number.strip_edges().left(24)
	player_name = player.strip_edges().left(12)
	if room_name.is_empty() or not (server_url.begins_with("ws://") or server_url.begins_with("wss://")):
		on_room_error("請填寫房號及 ws:// 或 wss:// 網址。")
		return
	phase = "lobby"
	menu()
	room.join(server_url,room_name,player_name)

func on_room_error(reason: String) -> void:
	restart()
	room_error = reason
	phase = "join"
	menu()

func on_room_message(data: Dictionary) -> void:
	match data.t:
		"roster":
			office.sync_desks(room)
			if phase == "lobby":
				if data.get("entered",false): spin()
				else: menu()
		"enter":
			if phase == "lobby": spin()
		"go":
			if phase == "waiting": start_day()
		"pass":
			if phase != "play" or not Shift.RECEIVING_STATIONS.has(data.task.get("type","")): return
			if data.task.get("locked",false) or data.task.get("bounced",false):
				game.receive_job(data.task,data.fromName)
			else: incoming.append(data)
		"reset":
			restart()

func ready_for_day() -> void:
	if room.id < 0:
		start_day()
	elif room.send("ready"):
		phase = "waiting"
		menu()

func stop_roll() -> void:
	phase = "rolled"
	game.apply_roll(roll)
	menu()

func start_day() -> void:
	phase = "play"
	menu()
	if DisplayServer.get_name() != "headless": music.play()
	render_hud()

func restart() -> void:
	room.leave()
	office.sync_desks(room)
	pass_available = 0
	status_clock = 0
	incoming.clear()
	flight = 0
	music.stop()
	clear_cards()
	game = Shift.new()
	office.actor.position = Vector3(0,0,0.5)
	feedback.text = ""
	last_cards = ""
	phase = "intro"
	menu()

func work() -> void:
	if not incoming.is_empty():
		resolve_incoming(true)
		return
	if game.active >= 0:
		game.hit()
		return
	var here := office.nearby()
	if Shift.JOBS.has(here): game.begin(here)
	elif here in room.DESKS:
		var target := room.occupant(here)
		if target.is_empty(): game.pass_job(here)
		else: send_job(target)
	elif here == "coffee":
		game.stress = maxf(0,game.stress-20)
		game.notice = "喝杯咖啡，壓力下降"

func resolve_incoming(pressed: bool) -> void:
	var packet: Dictionary = incoming.pop_front()
	var on_time := flight >= BOUNCE_START and flight <= BOUNCE_END
	flight = 0.0
	if pressed and on_time:
		var parcel: Dictionary = packet.task.duplicate()
		parcel.bounced = true
		if room.send("pass",{"to":int(packet.from),"task":parcel}):
			game.bounced += 1
			game.passed += 1
			game.notice = "已讀不回！彈回給 %s" % packet.fromName
			return
	game.receive_job(packet.task,packet.fromName,pressed and not on_time)

func send_job(target: Dictionary) -> void:
	if game.jobs.is_empty(): return
	var job := game.jobs[game.selected]
	if target.out or target.offline or room.statuses.get(int(target.id),{}).get("mode","") == "hospital":
		game.notice = "%s 現在無法收件" % target.name
		return
	if job.get("locked",false):
		game.notice = "這份工作已鎖定"
		return
	if game.elapsed < pass_available:
		game.notice = "甩鍋冷卻中"
		return
	var ticket := game.tickets > 0
	var parcel := {"type":Shift.WIRE_TYPES[job.kind],"urgency":int(job.urgent),"mess":job.until <= game.elapsed,"locked":ticket}
	if room.send("pass",{"to":int(target.id),"task":parcel}):
		game.remove_job(game.selected)
		game.passed += 1
		if ticket: game.tickets -= 1
		pass_available = game.elapsed + 5
		game.notice = "已轉交給 %s" % target.name

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo: return
	if event.keycode in [KEY_SPACE,KEY_E,KEY_J,KEY_ENTER]:
		match phase:
			"intro": spin()
			"rolling": stop_roll()
			"rolled": ready_for_day()
			"play": work()
			"end": restart()
	elif phase == "play" and event.keycode in [KEY_Q,KEY_TAB] and not game.jobs.is_empty() and game.active < 0:
		game.selected = (game.selected+1)%game.jobs.size()

func _process(dt: float) -> void:
	room.poll()
	if phase == "rolling":
		var previous := int(pending_roll*9)
		pending_roll += dt
		if int(pending_roll*9) != previous:
			for i in 3:
				roll[i] = BUFFS.pick_random()
				slot_icons[i].texture = load("res://assets/ui/reward-%s-v2.png" % roll[i])
		if pending_roll >= 1.2: stop_roll()
	if phase != "play": return
	if not incoming.is_empty():
		flight += dt / FLIGHT_SECONDS
		if flight >= BOUNCE_END: resolve_incoming(false)
	var dir := Input.get_vector("ui_left","ui_right","ui_up","ui_down")
	dir += Vector2(int(Input.is_key_pressed(KEY_D))-int(Input.is_key_pressed(KEY_A)),int(Input.is_key_pressed(KEY_S))-int(Input.is_key_pressed(KEY_W)))
	if game.active >= 0: dir = Vector2.ZERO
	var run := dir.length_squared()>0 and Input.is_key_pressed(KEY_SHIFT) and game.stamina > game.capacity*0.15
	var speed := 340.0 if run else 230.0
	var stress_ratio := game.stress/game.tolerance
	speed *= 0.8 if stress_ratio > 0.7 else 1.08 if stress_ratio < 0.3 else 1.0
	if game.stamina < game.capacity*0.25: speed *= 0.75
	office.walk(dir.normalized(),speed * game.speed_bonus / 68.8 * dt)
	var held := Input.is_key_pressed(KEY_SPACE) or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_J)
	game.tick(dt,run,held and office.nearby()=="cooler")
	if room.id >= 0:
		status_clock -= dt
		if status_clock <= 0:
			status_clock = 1
			room.send("status",{"s":{"mode":"play","kpi":game.kpi,"kpiDay":game.kpi,"wallet":game.kpi,"quota":0,"strikes":0,"tasks":game.jobs.size(),"stamina":game.stamina,"staminaMax":game.capacity,"stress":game.stress,"stressMax":game.tolerance,"passTotal":game.passed,"bounceTotal":game.bounced,"day":"週一","week":1,"rank":"試用期"}})
	if game.result != "":
		room.leave()
		office.sync_desks(room)
		phase = "end"
		music.stop()
		game.sound = "win" if game.stamina>0 else "lose"
		clear_cards()
		feedback.text = ""
		office.animate(false)
		menu()
	else: render_hud()
	if game.sound != "":
		effects.stream = load("res://assets/audio/%s.mp3"%game.sound)
		if DisplayServer.get_name() != "headless": effects.play()
		game.sound = ""

func clear_cards() -> void:
	for child in cards.get_children():
		cards.remove_child(child)
		child.queue_free()

func render_hud() -> void:
	var minutes := 540 + int(540 * game.elapsed / Shift.DAY)
	header.text = "週一   %02d:%02d      體力  %d/%d      壓力  %d/%d      KPI  %d      連擊  %d      甩鍋券  %d%s" % [minutes/60,minutes%60,ceili(game.stamina),game.capacity,int(game.stress),game.tolerance,game.kpi,game.combo,game.tickets,"      TOO MUCH!" if game.jobs.size()>=5 else ""]
	var stamp := str(game.selected)
	for job in game.jobs: stamp += "/%d:%d" % [job.id,ceili(job.until-game.elapsed)]
	if last_cards != stamp:
		last_cards = stamp
		clear_cards()
		for i in game.jobs.size():
			var job := game.jobs[i]
			var card := Label.new()
			var seconds := ceili(job.until-game.elapsed)
			card.text = "%s%s %s" % ["鎖 " if job.get("locked",false) else "",Shift.JOBS[job.kind][0],"%ds"%seconds if seconds>0 else "逾期"]
			label_style(card,14)
			card.add_theme_stylebox_override("normal",style(Color("#382932"),Color("#ff6054") if job.urgent or seconds<=3 else Color("#ffc52f") if i==game.selected else Color("#ad9792")))
			var icon := TextureRect.new()
			icon.texture = load("res://assets/ui/icon-%s.svg"%Office.ICONS[job.kind])
			icon.custom_minimum_size = Vector2(19,19)
			icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			cards.add_child(icon)
			cards.add_child(card)
	if game.notice != "":
		feedback.text = game.notice
		notice_until = game.elapsed + 1.8
		game.notice = ""
	elif game.elapsed >= notice_until: feedback.text = ""
	var site := office.nearby()
	hint.text = "WASD / 方向鍵 移動　　Shift 跑步　　Q 選工作　　靠近對應圖示按空白鍵"
	if site != "":
		var action := "空白鍵 開始工作"
		if site == "cooler": action = "按住空白鍵 回體力、降壓力"
		elif site == "coffee": action = "空白鍵 喝咖啡"
		elif site in ["aming","mei","chen"]: action = "空白鍵 轉交選取的工作"
		hint.text = "%s　｜　%s" % [room.occupant(site).get("name",Office.SITES[site][1]),action]
	meter.visible = game.active >= 0
	if meter.visible:
		hint.text = "%s　｜　指針進綠區按空白鍵，金區 PERFECT" % Shift.JOBS[game.jobs[game.selected].kind][0]
		meter.queue_redraw()
	if not incoming.is_empty():
		hint.text = "%s 的工作飛來了　｜　%s" % [incoming[0].fromName,"現在按空白鍵彈回！" if flight >= BOUNCE_START else "指針進入金區時按空白鍵"]
		meter.visible = true
		meter.queue_redraw()

func draw_meter() -> void:
	if not incoming.is_empty():
		meter.draw_rect(Rect2(0,0,426,42),Color("#28171c"))
		meter.draw_rect(Rect2(5,5,416,32),Color("#736372"))
		meter.draw_rect(Rect2(5+416*BOUNCE_START,5,416*(BOUNCE_END-BOUNCE_START),32),Color("#ffc52f"))
		meter.draw_rect(Rect2(3+416*flight,1,5,40),Color.WHITE)
		return
	if game.active < 0: return
	var kind: String = game.jobs[game.selected].kind
	var zone := game.zones(kind)
	meter.draw_rect(Rect2(0,0,426,42),Color("#28171c"))
	meter.draw_rect(Rect2(5,5,416,32),Color("#736372"))
	meter.draw_rect(Rect2(5+416*zone.x,5,416*(zone.y-zone.x),32),Color("#55e6a2"))
	meter.draw_rect(Rect2(5+416*zone.z,5,416*(zone.w-zone.z),32),Color("#ffc52f"))
	meter.draw_rect(Rect2(3+416*game.pointer(kind),1,5,40),Color.WHITE)
