import AppKit
import ApplicationServices

// Native accessibility, no mouse coordinates, messages, or composer writes.
func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}
func attr(_ element: AXUIElement, _ key: String) -> CFTypeRef? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, key as CFString, &value) == .success else { return nil }
    return value
}
func text(_ element: AXUIElement, _ key: String) -> String { attr(element, key) as? String ?? "" }
func label(_ element: AXUIElement) -> String {
    let title = text(element, kAXTitleAttribute)
    return title.isEmpty ? text(element, kAXDescriptionAttribute) : title
}
func children(_ element: AXUIElement) -> [AXUIElement] { attr(element, kAXChildrenAttribute) as? [AXUIElement] ?? [] }
func find(_ root: AXUIElement, depth: Int = 0, _ matches: (AXUIElement) -> Bool) -> AXUIElement? {
    if matches(root) { return root }
    if depth >= 32 { return nil }
    for child in children(root) {
        if let result = find(child, depth: depth + 1, matches) { return result }
    }
    return nil
}
func press(_ element: AXUIElement) {
    guard AXUIElementPerformAction(element, kAXPressAction as CFString) == .success else {
        fail("OpenBot no aceptó la pulsación")
    }
}
func selected(_ element: AXUIElement) -> Bool {
    let value = attr(element, kAXValueAttribute)
    return (value as? NSNumber)?.boolValue == true || (value as? String) == "1"
}

let args = Array(CommandLine.arguments.dropFirst())
guard let command = args.first else { fail("Falta la acción") }
if command == "open-release" {
    guard args.count == 2, args[1].range(of: "^[A-Za-z0-9][A-Za-z0-9_.-]*/[A-Za-z0-9][A-Za-z0-9_.-]*$", options: .regularExpression) != nil,
          let url = URL(string: "https://github.com/" + args[1] + "/releases") else { fail("No se ha configurado un repositorio de versiones válido") }
    guard NSWorkspace.shared.open(url) else { fail("No se pudo abrir la página de versiones") }
    print("opened"); exit(0)
}
guard AXIsProcessTrusted() else { fail("Stream Deck necesita permiso de Accesibilidad para seleccionar chats y activar el dictado") }
guard let app = NSRunningApplication.runningApplications(withBundleIdentifier: "app.openbot.desktop").first
    ?? NSWorkspace.shared.runningApplications.first(where: { $0.bundleURL?.lastPathComponent == "OpenBot.app" }) else {
    fail("Abre OpenBot primero")
}
let navigationLabels = ["Navegación de agentes", "Agent navigation"]
let root = AXUIElementCreateApplication(app.processIdentifier)
AXUIElementSetAttributeValue(root, "AXManualAccessibility" as CFString, kCFBooleanTrue)
if !["selection", "state", "check-voice", "check-chat"].contains(command) {
    app.activate(options: [])
    Thread.sleep(forTimeInterval: 0.2)
}
// Electron can expose off-Space windows through AXChildren but not AXWindows.
let focused = attr(root, kAXFocusedWindowAttribute)
let focusWindows: [AXUIElement] = focused.map { [unsafeBitCast($0, to: AXUIElement.self)] } ?? []
let windows = focusWindows + (attr(root, kAXWindowsAttribute) as? [AXUIElement] ?? [])
    + children(root).filter { text($0, kAXRoleAttribute) == kAXWindowRole }
guard let window = (windows + [root]).first(where: { find($0, depth: 0, { navigationLabels.contains(label($0)) }) != nil }) else {
    fail("No se encuentra la ventana principal de OpenBot")
}
let startVoice = ["Iniciar conversación por voz", "Start voice conversation"]
let endVoice = ["Terminar la conversación por voz", "End voice conversation"]
let startDictation = ["Crear instrucción con la voz", "Create prompt with voice", "Create a prompt with voice"]
let stopDictation = ["Detener grabación de voz", "Stop voice recording"]
let cancelDictation = ["Cancelar grabación de voz", "Cancel voice recording"]
func control(_ labels: [String]) -> AXUIElement? {
    find(window, { [kAXButtonRole, kAXCheckBoxRole, kAXRadioButtonRole].contains(text($0, kAXRoleAttribute)) && labels.contains(label($0)) })
}
func voiceState() -> [String: Any] {
    let live = control(endVoice) != nil
    let mute = control(["Silenciar el micrófono", "Mute microphone"])
    let speed = find(window, { text($0, kAXRoleAttribute) == kAXButtonRole && (label($0).hasPrefix("Velocidad de reproducción:") || label($0).hasPrefix("Playback speed:")) })
    let push = control(["Pulsar para hablar", "Push to talk"])
    let voicePanel = find(window, { text($0, kAXRoleAttribute) == kAXGroupRole && (label($0).hasPrefix("Conversación por voz con ") || label($0).hasPrefix("Voice conversation with ")) })
    let phase = voicePanel.flatMap { find($0, { text($0, kAXRoleAttribute) == kAXStaticTextRole && ["Escuchando", "Silenciado", "Pensando", "Hablando", "Iniciando", "Sin conexión", "Listening", "Muted", "Thinking", "Speaking", "Starting", "Offline"].contains(text($0, kAXValueAttribute)) }) }
    return ["live": live, "liveAvailable": live || control(startVoice) != nil, "muted": mute.map(selected) ?? false,
            "push": push.map(selected) ?? false, "speed": speed.map(label) ?? "",
            "phase": phase.map { text($0, kAXValueAttribute) } ?? "",
            "dictation": control(stopDictation) != nil ? "recording" : control(cancelDictation) != nil ? "busy" : control(startDictation) != nil ? "idle" : "unavailable"]
}
if command == "selection" || command == "state" {
    let names = Array(args.dropFirst())
    let nav = find(window, { navigationLabels.contains(label($0)) })
    let row = nav.flatMap { find($0, { text($0, kAXRoleAttribute) == kAXCheckBoxRole && selected($0) }) }
    let name = row.flatMap { item in names.first(where: { label(item) == $0 || label(item).hasPrefix($0 + ",") || label(item).hasPrefix($0 + ".") }) } ?? ""
    if command == "selection" { print(name) }
    else {
        var state = voiceState(); state["selection"] = name
        let data = try! JSONSerialization.data(withJSONObject: state, options: [.sortedKeys])
        print(String(data: data, encoding: .utf8)!)
    }
    exit(0)
}
if ["voice", "check-voice", "live", "mute", "interrupt", "mode", "speed", "cancel-dictation"].contains(command) {
    var button: AXUIElement?
    switch command {
    case "live": button = control(endVoice) ?? control(startVoice)
    case "mute": button = control(["Silenciar el micrófono", "Mute microphone"])
    case "interrupt": button = control(["Interrumpir", "Interrupt"])
    case "mode":
        let push = control(["Pulsar para hablar", "Push to talk"])
        button = push.map(selected) == true ? control(["Micrófono abierto", "Open microphone"]) : push
    case "speed": button = find(window, { text($0, kAXRoleAttribute) == kAXButtonRole && (label($0).hasPrefix("Velocidad de reproducción:") || label($0).hasPrefix("Playback speed:")) })
    case "cancel-dictation": button = control(cancelDictation)
    default: button = control(stopDictation) ?? control(startDictation)
    }
    guard let button else {
        if command == "cancel-dictation" { print("idle"); exit(0) }
        fail("El control de voz no está disponible en el chat activo")
    }
    guard (attr(button, kAXEnabledAttribute) as? NSNumber)?.boolValue != false else {
        if command == "interrupt" { print("idle"); exit(0) }
        fail("El control de voz está ocupado o no corresponde al estado actual")
    }
    if command != "check-voice" { press(button) }
    print("ok: " + label(button))
    exit(0)
}
if command == "threads" {
    // Threads of the active agent; without one, the global Threads page.
    let name = args.count >= 2 ? args[1] : ""
    let own = name.isEmpty ? nil : find(window, { text($0, kAXRoleAttribute) == kAXButtonRole && ["Hilos de " + name, "Threads of " + name, name + " threads"].contains(label($0)) })
    guard let button = own ?? control(["Hilos", "Threads"]) else { fail("No se encuentran los hilos en OpenBot") }
    press(button)
    print("ok: " + label(button))
    exit(0)
}
guard command == "chat" || command == "check-chat", args.count >= 2 else { fail("Acción desconocida") }
let name = args[1]
let sections = Array(args.dropFirst(2))
guard let nav = find(window, { navigationLabels.contains(label($0)) }) else { fail("Barra lateral no disponible") }
func target() -> AXUIElement? {
    let currentNav = find(window, { navigationLabels.contains(label($0)) }) ?? nav
    return find(currentNav, { text($0, kAXRoleAttribute) == kAXCheckBoxRole && (label($0) == name || label($0).hasPrefix(name + ",") || label($0).hasPrefix(name + ".")) })
}
if command == "check-chat" {
    guard let row = target() else { fail("Chat no visible: " + name) }
    print(selected(row) ? "selected" : "visible")
    exit(0)
}
if target() == nil {
    if let all = find(nav, { text($0, kAXRoleAttribute) == kAXRadioButtonRole && ["Todos", "All"].contains(label($0)) }) {
        press(all)
    }
    for section in sections where target() == nil {
        if let button = find(nav, { text($0, kAXRoleAttribute) == kAXButtonRole && label($0).hasPrefix(section + " ") && label($0).range(of: " [0-9]+ chats?$", options: .regularExpression) != nil }) {
            press(button)
            Thread.sleep(forTimeInterval: 0.12)
        }
    }
}
guard let row = target() else { fail("No se encuentra el chat de " + name) }
if !selected(row) { press(row) }
app.activate(options: [])
let deadline = Date().addingTimeInterval(1.5)
while Date() < deadline {
    if let checked = target(), selected(checked) { print("selected"); exit(0) }
    Thread.sleep(forTimeInterval: 0.1)
}
fail("No se ha podido confirmar la selección de " + name)
