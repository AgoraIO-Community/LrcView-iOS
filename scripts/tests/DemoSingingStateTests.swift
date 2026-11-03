import Foundation

@main
struct DemoSingingStateTests {
    static func main() {
        let suiteName = "DemoSingingStateTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defer { defaults.removePersistentDomain(forName: suiteName) }
        precondition(DemoSingingService.load(from: defaults) == .mcc)
        defaults.set("legacy-plugin", forKey: DemoSingingService.preferenceKey)
        precondition(DemoSingingService.load(from: defaults) == .mcc)
        DemoSingingService.tme.save(to: defaults)
        precondition(DemoSingingService.load(from: defaults) == .tme)

        var selection = DemoSongSelection()
        precondition(selection.next(count: 0) == nil)
        precondition(!selection.select(3, count: 3))
        precondition(selection.select(1, count: 3))
        precondition(selection.next(count: 3) == 2)
        precondition(selection.next(count: 3) == 0)
        precondition(selection.index == 0)

        var playback = DemoPlaybackState()
        precondition(!playback.seek(to: 1000, submit: { true }))
        playback.phase = .preparing
        precondition(!playback.seek(to: 1000, submit: { true }))
        playback.phase = .playing
        precondition(playback.seek(to: 12000, submit: { true }))
        playback.phase = .paused
        precondition(!playback.seek(to: 55000, submit: { false }))
        precondition(playback.position == 12000 && playback.phase == .paused)
        precondition(playback.seek(to: 55000, submit: { true }))
        precondition(playback.position == 55000 && playback.phase == .paused)
        playback.stop()
        precondition(playback.position == 0 && playback.phase == .idle)
        precondition(selection.index == 0, "stopping playback must preserve song selection")
        print("DemoSingingStateTests passed")
    }
}
