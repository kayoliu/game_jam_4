extends Node2D

const SPEED := 400.0

@onready var player: ColorRect = $Player


func _process(delta: float) -> void:
	var dir := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	player.position += dir * SPEED * delta
	var bounds := get_viewport_rect().size - player.size
	player.position = player.position.clamp(Vector2.ZERO, bounds)
