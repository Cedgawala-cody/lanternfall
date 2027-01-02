extends Node2D
## The window of Lanternfall. The game runs beside it (host.mjs) and says which pictures go where; this draws them with the
## graphics card, plays the sound and passes on the mouse and the keyboard. Both talk only inside this computer.

const CURSORS := {"pointer": Input.CURSOR_POINTING_HAND, "text": Input.CURSOR_IBEAM, "grab": Input.CURSOR_DRAG, "grabbing": Input.CURSOR_DRAG, "move": Input.CURSOR_MOVE, "not-allowed": Input.CURSOR_FORBIDDEN, "help": Input.CURSOR_HELP, "crosshair": Input.CURSOR_CROSS, "wait": Input.CURSOR_WAIT, "ew-resize": Input.CURSOR_HSIZE, "ns-resize": Input.CURSOR_VSIZE}
const KEYS := {KEY_ENTER: "Enter", KEY_KP_ENTER: "Enter", KEY_ESCAPE: "Escape", KEY_TAB: "Tab", KEY_BACKTAB: "Tab", KEY_BACKSPACE: "Backspace", KEY_DELETE: "Delete", KEY_INSERT: "Insert", KEY_HOME: "Home", KEY_END: "End", KEY_PAGEUP: "PageUp", KEY_PAGEDOWN: "PageDown", KEY_LEFT: "ArrowLeft", KEY_RIGHT: "ArrowRight", KEY_UP: "ArrowUp", KEY_DOWN: "ArrowDown", KEY_SPACE: " ", KEY_SHIFT: "Shift", KEY_CTRL: "Control", KEY_ALT: "Alt", KEY_F1: "F1", KEY_F2: "F2", KEY_F5: "F5", KEY_F11: "F11", KEY_F12: "F12"}
var ear := TCPServer.new(); var line: StreamPeerTCP; var guest: StreamPeerTCP; var word := ""; var pid := -1; var heard := PackedByteArray()
var pictures := {}; var sizes := {}; var layers: Array[RID] = []; var glue: CanvasItemMaterial; var note: Label; var voice: AudioStreamPlayer; var waves: AudioStreamGeneratorPlayback
var asked := false; var scale_ := 1.0; var last := Vector2i.ZERO; var again := 0; var picks: PopupMenu; var closing := 0.0; var wishes := ConfigFile.new(); var full := false; var still := 0.0; var shown := true; var args := {}; var frames := 0; var started := 0.0; var picked := false; var tip: Label; var tip_at := 0.0; var busy := 0; var popped := false; var docked := false; var home := Rect2i()

func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var p := a.split("=", true, 1); args[p[0]] = p[1] if p.size() > 1 else "1"
	glue = CanvasItemMaterial.new(); glue.blend_mode = CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA
	wishes.load("user://window.cfg"); get_window().min_size = Vector2i(380, 460); _place()
	note = Label.new(); note.text = "Lighting the lantern…"; note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; note.vertical_alignment = VERTICAL_ALIGNMENT_CENTER; var f := load("res://text.woff2"); note.add_theme_font_override("font", f); note.add_theme_font_size_override("font_size", 20); add_child(note)
	tip = Label.new(); tip.add_theme_font_override("font", f); var b := StyleBoxFlat.new(); b.bg_color = Color("14123a"); b.border_color = Color("5a59b8"); b.set_border_width_all(1); b.set_content_margin_all(7); tip.add_theme_stylebox_override("normal", b); tip.visible = false; tip.z_index = 100; add_child(tip)
	picks = PopupMenu.new(); picks.add_theme_font_override("font", f); var q := b.duplicate(); q.bg_color = Color("1d1b55"); picks.add_theme_stylebox_override("panel", q); var h := StyleBoxFlat.new(); h.bg_color = Color("3b37a0"); picks.add_theme_stylebox_override("hover", h); add_child(picks); picks.index_pressed.connect(func(i): say({"k": "picked", "v": i}))
	voice = AudioStreamPlayer.new(); var g := AudioStreamGenerator.new(); g.mix_rate = 32000; g.buffer_length = 0.4; voice.stream = g; add_child(voice); voice.play(); waves = voice.get_stream_playback()
	get_window().files_dropped.connect(func(l): say({"k": "files", "l": l}))
	_begin(); started = Time.get_ticks_msec()

func _place() -> void:
	var w := get_window(); var room := DisplayServer.screen_get_usable_rect(w.current_screen); var s := _dpi(); var size := Vector2i(int(wishes.get_value("w", "w", 1280) * s), int(wishes.get_value("w", "h", 800) * s))
	if args.has("size"): var p: PackedStringArray = args["size"].split("x"); size = Vector2i(int(p[0]), int(p[1]))
	size = Vector2i(mini(size.x, room.size.x - 16), mini(size.y, room.size.y - 48)) if room.size.x > 400 else size
	w.size = size; w.position = room.position + (room.size - size) / 2; w.always_on_top = wishes.get_value("w", "top", false); if wishes.get_value("w", "max", false) and not args.has("size"): w.mode = Window.MODE_MAXIMIZED

func _dpi() -> float: return clampf(DisplayServer.screen_get_dpi() / 96.0, 1.0, 3.0) if OS.has_feature("windows") else 1.0

func _begin() -> void:
	if ear.listen(0, "127.0.0.1") != OK: note.text = "Lanternfall could not start."; return
	word = Crypto.new().generate_random_bytes(24).hex_encode(); var base := OS.get_executable_path().get_base_dir(); var node: String = args.get("node", base.path_join("engine/node.exe")); var host: String = args.get("host", base.path_join("engine/host.mjs")); var l := [host, "port=%d" % ear.get_local_port(), "word=" + word, "game=" + args.get("game", base.path_join("game")), "data=" + args.get("data", OS.get_user_data_dir().path_join("game"))]
	for k in ["stay", "check"]: if args.has(k): l.append(k + "=" + args[k])
	pid = OS.create_process(node, l, false); if pid <= 0: note.text = "A part of Lanternfall is missing.\nInstall it again from the website."

func say(o: Dictionary) -> void:
	if line and line.get_status() == StreamPeerTCP.STATUS_CONNECTED: line.put_data((JSON.stringify(o) + "\n").to_utf8_buffer())

func _process(dt: float) -> void:
	if closing > 0.0:
		closing -= dt; if closing <= 0.0 or (line and (line.poll() != OK or line.get_status() != StreamPeerTCP.STATUS_CONNECTED)): get_tree().quit()
		return
	if not line: _greet(); return
	line.poll(); if line.get_status() != StreamPeerTCP.STATUS_CONNECTED: _lost(); return
	var size := get_window().size; var s := _dpi() * float(wishes.get_value("w", "zoom", 1.0))
	if size != last or s != scale_: last = size; scale_ = s; say({"k": "size", "w": size.x, "h": size.y, "s": s}); note.size = size
	_read(); if not asked: asked = true; say({"k": "next"})
	if tip_at > 0.0: tip_at -= dt; if tip_at <= 0.0: var m := get_viewport().get_mouse_position(); tip.reset_size(); tip.position = Vector2(clampf(m.x + 12, 4, size.x - tip.size.x - 4), clampf(m.y + 20, 4, size.y - tip.size.y - 4)); tip.visible = true
	var v := get_window().mode != Window.MODE_MINIMIZED and get_window().visible; if v != shown: shown = v; say({"k": "shown", "v": v})
	Engine.max_fps = 0 if shown else 10

func _greet() -> void:
	if guest:
		guest.poll(); if guest.get_available_bytes() >= 49: var t: String = guest.get_data(49)[1].get_string_from_ascii().strip_edges(); if t == word: line = guest; line.set_no_delay(true); ear.stop(); get_window().grab_focus()
		else: guest.disconnect_from_host()
		if guest.get_status() != StreamPeerTCP.STATUS_CONNECTED or line: guest = null
	elif ear.is_connection_available(): guest = ear.take_connection()
	elif pid > 0 and not OS.is_process_running(pid) and Time.get_ticks_msec() - started > 3000: note.text = "Lanternfall could not start.\nInstall it again from the website."; pid = -1

func _lost() -> void:
	line = null; heard.clear(); asked = false; for i in layers: RenderingServer.canvas_item_clear(i)
	note.visible = true; again += 1; if again > 3: note.text = "Lanternfall stopped.\nClose it and open it again."; pid = -1; return
	note.text = "One moment…"; last = Vector2i.ZERO; _drop(); started = Time.get_ticks_msec(); _begin()

func _drop() -> void:
	for id in pictures: RenderingServer.free_rid(pictures[id])
	pictures.clear(); sizes.clear()

func _read() -> void:
	# Windows hands over at most a small piece at a time: keep taking until the whole frame is here, but never hold up the window.
	var until := Time.get_ticks_usec() + 14000; var want := -1
	while true:
		var n := line.get_available_bytes(); if n > 0: heard.append_array(line.get_data(n)[1])
		if n <= 0 or heard.size() > 24000000:
			if want < 0: want = _missing()
			if want <= 0 or heard.size() >= want or Time.get_ticks_usec() > until: break
			OS.delay_usec(60); line.poll(); if line.get_status() != StreamPeerTCP.STATUS_CONNECTED: break
		elif want > 0 and heard.size() >= want: want = -1
	var i := 0; var all := heard.size()
	while all - i >= 4:
		var l := heard.decode_u32(i); if all - i - 4 < l: break
		_take(i + 4, l); i += 4 + l
	if i > 0: heard = heard.slice(i)

## How many bytes there must be before the last message that has begun is complete; 0 when nothing is half done.
func _missing() -> int:
	var i := 0; var all := heard.size()
	while all - i >= 4:
		var l := heard.decode_u32(i); i += 4 + l
		if i > all: return i
	return 0 if all == i else i + 4

func _take(i: int, l: int) -> void:
	match heard[i]:
		1: _told(JSON.parse_string(heard.slice(i + 1, i + l).get_string_from_utf8()))
		2:
			var id := heard.decode_u32(i + 1); var w := heard.decode_u16(i + 5); var h := heard.decode_u16(i + 7); var im := Image.create_from_data(w, h, false, Image.FORMAT_RGBA8, heard.slice(i + 9, i + l))
			if pictures.has(id) and sizes[id] == Vector2i(w, h): RenderingServer.texture_2d_update(pictures[id], im, 0)
			else:
				if pictures.has(id): RenderingServer.free_rid(pictures[id])
				pictures[id] = RenderingServer.texture_2d_create(im); sizes[id] = Vector2i(w, h)
		3: for k in range(i + 1, i + l, 4): var id := heard.decode_u32(k); if pictures.has(id): RenderingServer.free_rid(pictures[id]); pictures.erase(id); sizes.erase(id)
		4: _show(i); asked = false; frames += 1
		_: pass
	if heard[i] == 5 and waves: _sound(i, l)
	if heard[i] == 6: asked = false

func _sound(i: int, l: int) -> void:
	var c := (l - 1) >> 1; if waves.get_frames_available() < c: return
	var s := PackedVector2Array(); s.resize(c); for k in c: var v := heard.decode_s16(i + 1 + k * 2) / 32768.0; s[k] = Vector2(v, v)
	waves.push_buffer(s)

func _layer(k: int) -> RID:
	while layers.size() <= k: var c := RenderingServer.canvas_item_create(); RenderingServer.canvas_item_set_parent(c, get_canvas_item()); RenderingServer.canvas_item_set_draw_index(c, layers.size()); RenderingServer.canvas_item_set_material(c, glue.get_rid()); layers.append(c)
	return layers[k]

func _show(i: int) -> void:
	var n := heard.decode_u32(i + 1); i += 5; var k := -1; var near := -1; var c: RID
	for d in n:
		var id := heard.decode_u32(i); var f := heard[i + 4]; var m := heard[i + 5]; var r := heard.decode_float(i + 6); var a := heard.decode_float(i + 10); i += 14
		if f != near: near = f; k += 1; c = _layer(k); RenderingServer.canvas_item_clear(c); RenderingServer.canvas_item_set_default_texture_filter(c, RenderingServer.CANVAS_ITEM_TEXTURE_FILTER_NEAREST if f else RenderingServer.CANVAS_ITEM_TEXTURE_FILTER_LINEAR)
		var p := PackedVector2Array(); var u := PackedVector2Array(); p.resize(m); u.resize(m)
		for j in m: p[j] = Vector2(heard.decode_float(i), heard.decode_float(i + 4)); u[j] = Vector2(heard.decode_float(i + 8), heard.decode_float(i + 12)); i += 16
		if not pictures.has(id): continue
		var t := PackedInt32Array(); for j in range(1, m - 1): t.append(0); t.append(j); t.append(j + 1)
		RenderingServer.canvas_item_add_triangle_array(c, t, p, PackedColorArray([Color(r, r, r, a)]), u, PackedInt32Array(), PackedFloat32Array(), pictures[id])
	for j in range(k + 1, layers.size()): RenderingServer.canvas_item_clear(layers[j])
	if n > 0 and note.visible: note.visible = false

func _told(m: Variant) -> void:
	if not m is Dictionary: return
	match m.k:
		"word": note.text = m.t
		"cursor": Input.set_default_cursor_shape(CURSORS.get(m.c, Input.CURSOR_ARROW))
		"tip": tip.visible = false; tip.text = m.t; tip_at = 0.6 if m.t != "" else 0.0
		"copy": DisplayServer.clipboard_set(m.t)
		"link": if m.u.begins_with("https://"): OS.shell_open(m.u)
		"front": get_window().move_to_foreground(); get_window().grab_focus()
		"say": OS.alert(m.t, "Lanternfall")
		"again": _quiet_restart()
		"pick":
			picks.clear(); picks.add_theme_font_size_override("font_size", int(15 * scale_)); for j in m.l.size(): picks.add_radio_check_item(m.l[j].t); picks.set_item_checked(j, j == int(m.at)); picks.set_item_disabled(j, m.l[j].get("off", false))
			picks.max_size = Vector2i(900, int(420 * scale_)); picks.popup(Rect2i(Vector2i(int(m.x * scale_), int(m.y * scale_)) + (Vector2i.ZERO if get_viewport().gui_embed_subwindows else get_window().position), Vector2i(int(m.w * scale_), 0)))
		"color": _color(m)
		"choose": DisplayServer.file_dialog_show("Choose a file", "", "", false, DisplayServer.FILE_DIALOG_MODE_OPEN_FILES if m.many else DisplayServer.FILE_DIALOG_MODE_OPEN_FILE, PackedStringArray(["*.png,*.jpg,*.jpeg,*.webp;Pictures"]) if "image" in m.a else PackedStringArray(), func(ok, l, _f): if ok: say({"k": "files", "l": l}))
		"file": DisplayServer.file_dialog_show("Save", OS.get_system_dir(OS.SYSTEM_DIR_DOWNLOADS), m.n, false, DisplayServer.FILE_DIALOG_MODE_SAVE_FILE, PackedStringArray(), func(ok, l, _f): if ok: var o := FileAccess.open(l[0], FileAccess.WRITE); if o: o.store_buffer(Marshalls.base64_to_raw(m.b)))
		"shot": await RenderingServer.frame_post_draw; get_viewport().get_texture().get_image().save_png(m.f); say({"k": "shot"})
		"info": say({"k": "info", "fps": Engine.get_frames_per_second(), "frames": frames, "card": RenderingServer.get_video_adapter_name(), "pictures": pictures.size()})
		"pop":
			var w := get_window(); if not popped: _keep(); popped = true; w.mode = Window.MODE_WINDOWED; w.min_size = Vector2i(180, 130); w.always_on_top = true; home = Rect2i(w.position, w.size); var r := DisplayServer.screen_get_usable_rect(w.current_screen); w.size = Vector2i(Vector2(m.w, m.h) * scale_); w.position = r.end - w.size - Vector2i(16, 16)
			else: var e := w.position + w.size; w.size = Vector2i(Vector2(m.w, m.h) * scale_); w.position = e - w.size
		"dock": _dock(m)
		"unpop":
			if popped: popped = false; var w := get_window(); w.min_size = Vector2i(380, 460); w.always_on_top = wishes.get_value("w", "top", false); w.size = home.size; w.position = home.position; if wishes.get_value("w", "max", false) and not args.has("size"): w.mode = Window.MODE_MAXIMIZED
		"quit": get_tree().quit()

## The strip just above the taskbar: no frame, always in front, as wide as wished. It remembers where it was put.
func _dock(m: Dictionary) -> void:
	var w := get_window(); var r := DisplayServer.screen_get_usable_rect(w.current_screen)
	if m.get("drag", false): if docked: w.start_drag(); return
	if m.on:
		var size := Vector2i(int(r.size.x * float(m.get("wide", 1.0))), int(float(m.h) * scale_)); var at: Vector2i
		if not docked: _keep(); docked = true; home = Rect2i(w.position, w.size); w.mode = Window.MODE_WINDOWED; w.borderless = true; w.always_on_top = true; w.min_size = Vector2i(200, 40); at = wishes.get_value("dock", "at", Vector2i(r.get_center().x, r.end.y))
		else: at = Vector2i(w.position.x + w.size.x / 2, w.position.y + w.size.y)
		var p := Vector2i(at.x - size.x / 2, at.y - size.y); w.size = size; w.position = Vector2i(clampi(p.x, r.position.x, maxi(r.position.x, r.end.x - size.x)), clampi(p.y, r.position.y, r.end.y - size.y))
	elif docked:
		_dock_keep(); docked = false; w.borderless = false; w.min_size = Vector2i(380, 460); w.always_on_top = wishes.get_value("w", "top", false); w.size = home.size; w.position = home.position; if wishes.get_value("w", "max", false) and not args.has("size"): w.mode = Window.MODE_MAXIMIZED

func _dock_keep() -> void:
	var w := get_window(); wishes.set_value("dock", "at", Vector2i(w.position.x + w.size.x / 2, w.position.y + w.size.y)); wishes.save("user://window.cfg")

func _quiet_restart() -> void: say({"k": "bye"}); again = 0

func _color(m: Dictionary) -> void:
	var p := PopupPanel.new(); var c := ColorPicker.new(); c.edit_alpha = false; c.color = Color(m.v); c.presets_visible = false; p.add_child(c); add_child(p); c.color_changed.connect(func(v): say({"k": "picked", "v": "#" + v.to_html(false)})); p.popup_hide.connect(p.queue_free); p.popup(Rect2i(Vector2i(int(m.x * scale_), int(m.y * scale_)), Vector2i.ZERO))

func _input(e: InputEvent) -> void:
	if e is InputEventMouseMotion: tip.visible = false; say({"k": "mouse", "t": "move", "x": e.position.x, "y": e.position.y, "b": 0})
	elif e is InputEventMouseButton:
		tip.visible = false; tip_at = 0.0
		if e.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN, MOUSE_BUTTON_WHEEL_LEFT, MOUSE_BUTTON_WHEEL_RIGHT]:
			if not e.pressed: return
			if e.ctrl_pressed: _zoom(1 if e.button_index == MOUSE_BUTTON_WHEEL_UP else -1); return
			var f: float = 100.0 * (e.factor if e.factor > 0 else 1.0); say({"k": "wheel", "x": e.position.x, "y": e.position.y, "dx": {MOUSE_BUTTON_WHEEL_LEFT: -f, MOUSE_BUTTON_WHEEL_RIGHT: f}.get(e.button_index, 0.0), "dy": {MOUSE_BUTTON_WHEEL_UP: -f, MOUSE_BUTTON_WHEEL_DOWN: f}.get(e.button_index, 0.0)}); return
		var b: int = {MOUSE_BUTTON_LEFT: 0, MOUSE_BUTTON_MIDDLE: 1, MOUSE_BUTTON_RIGHT: 2}.get(e.button_index, 3); if b > 2: return
		say({"k": "mouse", "t": "down" if e.pressed else "up", "x": e.position.x, "y": e.position.y, "b": b, "n": 2 if e.double_click or (not e.pressed and busy == 2) else 1}); busy = 2 if e.pressed and e.double_click else 1 if e.pressed else 0
	elif e is InputEventKey:
		if e.pressed and not e.echo:
			if e.keycode == KEY_F11: _full(not full); return
			if e.ctrl_pressed and e.keycode in [KEY_EQUAL, KEY_PLUS, KEY_KP_ADD]: _zoom(1); return
			if e.ctrl_pressed and e.keycode in [KEY_MINUS, KEY_KP_SUBTRACT]: _zoom(-1); return
			if e.ctrl_pressed and e.keycode == KEY_0: wishes.set_value("w", "zoom", 1.0); return
			if e.ctrl_pressed and e.shift_pressed and e.keycode == KEY_T: var w := get_window(); w.always_on_top = not w.always_on_top; wishes.set_value("w", "top", w.always_on_top); return
		var ch := char(e.unicode) if e.unicode >= 32 and e.unicode != 127 else ""; var key: String = KEYS.get(e.keycode, ch if ch != "" else OS.get_keycode_string(e.keycode).to_lower()); var o := {"k": "key", "t": "down" if e.pressed else "up", "key": key, "code": _code(e), "c": e.ctrl_pressed, "s": e.shift_pressed, "a": e.alt_pressed, "r": e.echo, "text": "" if e.ctrl_pressed and not e.alt_pressed else ch}
		if e.pressed and e.ctrl_pressed and e.keycode == KEY_V: o["clip"] = DisplayServer.clipboard_get()
		say(o); get_viewport().set_input_as_handled()

func _code(e: InputEventKey) -> String:
	var n := OS.get_keycode_string(e.physical_keycode); return "Key" + n if n.length() == 1 and n >= "A" and n <= "Z" else "Digit" + n if n.length() == 1 and n >= "0" and n <= "9" else "Space" if n == "Space" else KEYS.get(e.physical_keycode, n)

func _zoom(d: int) -> void: wishes.set_value("w", "zoom", clampf(snappedf(float(wishes.get_value("w", "zoom", 1.0)) + d * 0.1, 0.1), 0.6, 2.0))

func _full(on: bool) -> void:
	var w := get_window(); if on: _keep(); full = true; w.mode = Window.MODE_FULLSCREEN
	else: w.mode = Window.MODE_MAXIMIZED if wishes.get_value("w", "max", false) else Window.MODE_WINDOWED; full = false

func _keep() -> void:
	var w := get_window(); if full or popped or docked or args.has("size"): return
	if w.mode != Window.MODE_MINIMIZED: wishes.set_value("w", "max", w.mode == Window.MODE_MAXIMIZED); if w.mode == Window.MODE_WINDOWED: wishes.set_value("w", "w", int(w.size.x / _dpi())); wishes.set_value("w", "h", int(w.size.y / _dpi()))
	wishes.save("user://window.cfg")

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_MOUSE_EXIT: say({"k": "mouse", "t": "leave", "x": -1, "y": -1, "b": 0})
	elif what == NOTIFICATION_WM_CLOSE_REQUEST:
		if popped and line: say({"k": "unpop"}); return
		if docked: _dock_keep()
		_keep(); if line: say({"k": "bye"}); get_window().hide(); closing = 3.0
		else: get_tree().quit()
