import Foundation

enum DemoSingingService: String, CaseIterable {
    case mcc, tme
    static let preferenceKey = "DemoSingingService"
    var title: String { self == .mcc ? "音集协" : "TME" }
    static func load(from defaults: UserDefaults = .standard) -> Self {
        Self(rawValue: defaults.string(forKey: preferenceKey) ?? "") ?? .mcc
    }
    func save(to defaults: UserDefaults = .standard) { defaults.set(rawValue, forKey: Self.preferenceKey) }
}

struct DemoSongSelection {
    private(set) var index: Int?
    mutating func select(_ value: Int, count: Int) -> Bool {
        guard (0..<count).contains(value) else { return false }
        index = value
        return true
    }
    mutating func next(count: Int) -> Int? {
        guard count > 0 else { return nil }
        let value = ((index ?? -1) + 1) % count
        index = value
        return value
    }
}

struct DemoPlaybackState {
    enum Phase { case idle, preparing, playing, paused }
    var phase: Phase = .idle
    private(set) var position: UInt = 0
    mutating func seek(to target: UInt, submit: () -> Bool) -> Bool {
        guard phase == .playing || phase == .paused, submit() else { return false }
        position = target
        return true
    }
    mutating func stop() { phase = .idle; position = 0 }
}
