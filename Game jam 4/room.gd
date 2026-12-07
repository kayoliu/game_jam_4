extends RefCounted

signal message(data: Dictionary)
signal failed(reason: String)

const DESKS := ["aming", "mei", "chen"]
var socket: WebSocketPeer
var id := -1
var players: Array = []
var room_name := ""
var nickname := ""
var greeted := false
var deadline := 0
var statuses := {}

func join(url: String, room: String, player: String) -> void:
	leave()
	room_name = room.strip_edges()
	nickname = player.strip_edges()
	socket = WebSocketPeer.new()
	deadline = Time.get_ticks_msec() + 8000
	if socket.connect_to_url(url.strip_edges()) != OK:
		fail("無法開啟連線，請檢查伺服器網址。")

func send(kind: String, data: Dictionary = {}) -> bool:
	if not socket or socket.get_ready_state() != WebSocketPeer.STATE_OPEN: return false
	var packet := data.duplicate()
	packet.t = kind
	return socket.send_text(JSON.stringify(packet)) == OK

func poll() -> void:
	if not socket: return
	socket.poll()
	if socket.get_ready_state() == WebSocketPeer.STATE_CLOSED:
		fail("與房間的連線已中斷。")
		return
	if id < 0 and Time.get_ticks_msec() >= deadline:
		fail("連線逾時，請確認房間伺服器已啟動。")
		return
	if socket.get_ready_state() != WebSocketPeer.STATE_OPEN: return
	if not greeted:
		greeted = send("hello", {"room":room_name, "name":nickname})
	while socket and socket.get_available_packet_count() > 0:
		var data = JSON.parse_string(socket.get_packet().get_string_from_utf8())
		if not data is Dictionary: continue
		match data.get("t",""):
			"error":
				fail(data.get("msg","加入失敗"))
				return
			"welcome": id = int(data.id)
			"roster": players = data.players
			"status": statuses[int(data.from)] = data.s
		message.emit(data)

func me() -> Dictionary:
	for p in players:
		if int(p.id) == id: return p
	return {}

func occupant(desk: String) -> Dictionary:
	var local := me()
	if local.is_empty(): return {}
	for p in players:
		if int(p.id) == id: continue
		var seat := int(p.seat)
		if seat > int(local.seat): seat -= 1
		if seat >= 0 and seat < DESKS.size() and DESKS[seat] == desk: return p
	return {}

func fail(reason: String) -> void:
	leave()
	failed.emit(reason)

func leave() -> void:
	if socket:
		if socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
			socket.close(1000, "leave")
			socket.poll()
		socket = null
	greeted = false
	id = -1
	players = []
	statuses.clear()
