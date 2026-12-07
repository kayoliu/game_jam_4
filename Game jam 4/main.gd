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
				button("打卡上班　[空白鍵]",start_day)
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
	game = Shift.new()
	office.actor.position = Vector3(0,0,0.5)
	feedback.text = ""
	last_cards = ""
	phase = "intro"
	menu()

func work() -> void:
	if game.active >= 0:
		game.hit()
		return
	var here := office.nearby()
	if Shift.JOBS.has(here): game.begin(here)
	elif here in ["aming","mei","chen"]: game.pass_job(here)
	elif here == "coffee":
		game.stress = maxf(0,game.stress-20)
		game.notice = "喝杯咖啡，壓力下降"

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo: return
	if event.keycode in [KEY_SPACE,KEY_E,KEY_J,KEY_ENTER]:
		match phase:
			"intro": spin()
			"rolling": stop_roll()
			"rolled": start_day()
			"play": work()
			"end": restart()
	elif phase == "play" and event.keycode in [KEY_Q,KEY_TAB] and not game.jobs.is_empty() and game.active < 0:
		game.selected = (game.selected+1)%game.jobs.size()

func _process(dt: float) -> void:
	if phase == "rolling":
		var previous := int(pending_roll*9)
		pending_roll += dt
		if int(pending_roll*9) != previous:
			for i in 3:
				roll[i] = BUFFS.pick_random()
				slot_icons[i].texture = load("res://assets/ui/reward-%s-v2.png" % roll[i])
		if pending_roll >= 1.2: stop_roll()
	if phase != "play": return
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
	if game.result != "":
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
			card.text = "%s %s" % [Shift.JOBS[job.kind][0],"%ds"%seconds if seconds>0 else "逾期"]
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
		hint.text = "%s　｜　%s" % [Office.SITES[site][1],action]
	meter.visible = game.active >= 0
	if meter.visible:
		hint.text = "%s　｜　指針進綠區按空白鍵，金區 PERFECT" % Shift.JOBS[game.jobs[game.selected].kind][0]
		meter.queue_redraw()

func draw_meter() -> void:
	if game.active < 0: return
	var kind: String = game.jobs[game.selected].kind
	var zone := game.zones(kind)
	meter.draw_rect(Rect2(0,0,426,42),Color("#28171c"))
	meter.draw_rect(Rect2(5,5,416,32),Color("#736372"))
	meter.draw_rect(Rect2(5+416*zone.x,5,416*(zone.y-zone.x),32),Color("#55e6a2"))
	meter.draw_rect(Rect2(5+416*zone.z,5,416*(zone.w-zone.z),32),Color("#ffc52f"))
	meter.draw_rect(Rect2(3+416*game.pointer(kind),1,5,40),Color.WHITE)
