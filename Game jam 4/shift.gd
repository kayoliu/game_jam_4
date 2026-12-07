extends RefCounted

# Probation data from office/src/game3d.js and work-minigames.js.
const JOBS := {
	"pc": ["回覆 Email", 30, 10, 20, 2.6, 0.8],
	"cabinet": ["整理資料", 40, 20, 32, 0.75, 0.9],
	"phone": ["聯絡客戶", 18, 6, 14, 0.85, 0.0]
}
const DAY := 120.0
const WIRE_TYPES := {"pc":"email","cabinet":"filing","phone":"client"}
const RECEIVING_STATIONS := {
	"email":"pc","code":"pc","expense":"pc","clearBugs":"pc",
	"filing":"cabinet","report":"cabinet","documentReport":"cabinet","printData":"cabinet",
	"reviseAgain":"cabinet","stampFiles":"cabinet","client":"phone","call":"phone"
}
var jobs: Array[Dictionary] = []
var elapsed := 0.0
var stamina := 100.0
var stress := 0.0
var capacity := 100.0
var tolerance := 60.0
var speed_bonus := 1.0
var tickets := 0
var next_wave := 3.0
var next_call := 8.0
var drain_clock := 0.0
var sequence := 0
var combo := 0
var last_kind := ""
var kpi := 0
var completed := 0
var passed := 0
var bounced := 0
var expired := 0
var lock_until := 0.0
var active := -1
var started := 0.0
var difficulty := 0.0
var notice := ""
var sound := ""
var result := ""
var selected := 0
var grudge := 0
var grudge_clock := 0.0

func apply_roll(roll: Array) -> void:
	for symbol in ["speed", "stress", "stamina", "pass"]:
		var n := roll.count(symbol)
		match symbol:
			"speed": speed_bonus += 0.5 if n == 3 else 0.1 * n
			"stress": tolerance += 60 if n == 3 else 15 * n
			"stamina": capacity += 60 if n == 3 else 15 * n
			"pass": tickets += 4 if n == 3 else n
	stamina = capacity

func add_job(kind: String, urgent := false) -> void:
	if jobs.size() >= 10:
		stress = minf(tolerance, stress + 18)
		return
	sequence += 1
	var seconds: float = JOBS[kind][1] * 0.6 * (0.8 if urgent else 1.0)
	jobs.append({"id": sequence, "kind": kind, "until": elapsed + seconds, "urgent": urgent})

func remove_job(i: int) -> void:
	if active == jobs[i].id: active = -1
	jobs.remove_at(i)
	if i < selected: selected -= 1
	selected = clampi(selected, 0, maxi(0, jobs.size() - 1))
	if jobs.is_empty(): next_wave = minf(next_wave, elapsed + 1.2)

func receive_job(parcel: Dictionary, sender: String, hurried := false) -> void:
	var kind: String = RECEIVING_STATIONS.get(parcel.get("type",""),"")
	if kind.is_empty(): return
	var before := jobs.size()
	add_job(kind,true)
	if hurried: stress = minf(tolerance,stress + 15)
	if jobs.size() == before:
		notice = "%s 轉來工作，待辦爆滿！" % sender
		return
	var job := jobs.back() as Dictionary
	job.locked = parcel.get("locked",false)
	if parcel.get("mess",false): job.until = elapsed
	elif hurried: job.until = elapsed + (job.until - elapsed) * 0.6
	notice = "%s 轉來%s" % [sender,JOBS[kind][0]]
	sound = "bossDrop"

func tick(dt: float, running: bool, drinking: bool) -> void:
	if result != "": return
	elapsed = minf(DAY, elapsed + dt)
	var ratio := elapsed / DAY
	var gain := maxf(0, jobs.size() - 2) + (6 if jobs.size() >= 5 else 0)
	stress = clampf(stress + dt * (gain * (1 + 0.2 * ratio) - (8 if drinking else 0)), 0, tolerance)
	if running: stamina = maxf(capacity * 0.15, stamina - 3 * dt)
	if drinking: stamina = minf(capacity, stamina + 8 * dt)
	drain_clock += dt
	while drain_clock >= 4:
		drain_clock -= 4
		stamina = maxf(0, stamina - 2 - 3 * stress / tolerance * (1 + 0.2 * ratio))
	if stamina <= 0 or elapsed >= DAY:
		result = "送醫休養" if stamina <= 0 else "下班結算"
		active = -1
		return
	if elapsed >= next_wave:
		var count := 4 if jobs.is_empty() and sequence > 0 else 2
		for i in count: add_job(JOBS.keys().pick_random(), randf() < 0.1)
		next_wave = elapsed + 18
		notice = "老闆加碼！"
		sound = "bossDrop"
	if elapsed >= next_call:
		add_job("phone")
		next_call = elapsed + 18
	for i in range(jobs.size() - 1, -1, -1):
		if elapsed >= jobs[i].until + 3:
			expired += 1
			combo = 0
			last_kind = ""
			stress = minf(tolerance, stress + 20)
			remove_job(i)
		elif jobs[i].id == active and elapsed >= jobs[i].until: active = -1
	if active >= 0 and elapsed - started >= 3: miss()
	if grudge > 0 and elapsed >= grudge_clock:
		grudge -= 1
		grudge_clock = elapsed + 12

func begin(kind: String) -> void:
	if elapsed < lock_until or active >= 0: return
	for offset in jobs.size():
		var i := (selected + offset) % jobs.size()
		if jobs[i].kind == kind and jobs[i].until > elapsed:
			selected = i
			active = jobs[i].id
			started = elapsed
			difficulty = stress / tolerance
			return
	notice = "這一站目前沒有待辦"

func zones(kind: String) -> Vector4:
	if kind == "pc": return Vector4(0.38, 1, 0.8, 1)
	if kind == "cabinet": return Vector4(0.5-0.52/2.4, 0.5+0.52/2.4, 0.45, 0.55)
	var scale := 1 - 0.55 * difficulty
	return Vector4(0.5-0.16*scale, 0.5+0.16*scale, 0.5-0.05*scale, 0.5+0.05*scale)

func pointer(kind: String) -> float:
	var phase: float = (elapsed - started) * JOBS[kind][4] * (1 + JOBS[kind][5] * difficulty)
	return pingpong(phase, 1.0)

func miss() -> void:
	active = -1
	lock_until = elapsed + 0.3
	stress = minf(tolerance, stress + 4)
	combo = 0
	last_kind = ""
	notice = "MISS　再試一次"
	sound = "miss"

func hit() -> void:
	if active < 0: return
	var job := jobs[selected]
	var kind: String = job.kind
	var pos := pointer(kind)
	var zone := zones(kind)
	if pos < zone.x or pos > zone.y:
		miss()
		return
	var perfect := pos >= zone.z and pos <= zone.w
	if kind != last_kind: combo += 1
	last_kind = kind
	var mult := 2.5 if combo >= 10 else 2.0 if combo >= 6 else 1.5 if combo >= 3 else 1.0
	if job.urgent: mult *= 1.5
	var reward := roundi((JOBS[kind][2] + int(perfect)) * mult)
	stress = maxf(0, stress - JOBS[kind][3] * mult)
	completed += 1
	kpi += reward
	remove_job(selected)
	notice = "%s　+%d KPI" % ["PERFECT" if perfect else "GOOD", reward]
	sound = "perfect" if perfect else "good"

func pass_job(person: String) -> void:
	if jobs.is_empty(): return
	if jobs[selected].get("locked",false):
		notice = "這份工作已鎖定"
		return
	var kind: String = jobs[selected].kind
	remove_job(selected)
	passed += 1
	notice = "已將工作交給同事"
	if tickets > 0:
		tickets -= 1
		notice = "使用甩鍋券，安全交接"
	elif person == "aming":
		grudge += 1
		grudge_clock = elapsed + 12
		if grudge >= 4:
			grudge = 0
			add_job(kind, true)
			notice = "阿明忙翻了，退回一份急件"
	elif person == "mei":
		stress = minf(tolerance, stress + 16)
		combo = 0
		last_kind = ""
		notice = "小美向老闆告狀了！"
	elif randf() < 0.5:
		add_job(kind, true)
		notice = "小陳做壞了，急件退回"
