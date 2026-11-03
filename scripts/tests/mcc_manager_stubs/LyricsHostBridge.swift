import Foundation

// The real models, LRC parser, tone parser and preparation run in this module.
// Only the UIKit view entry points and UI-independent extension dependencies
// are supplied here so the manager can be exercised by a host executable.
public enum KaraokeView {
    public static func parseTMEToneData(_ toneFilePath: String, _ lyricFilePath: String) -> LyricModel? {
        guard let tone = try? Data(contentsOf: URL(fileURLWithPath: toneFilePath)),
              let lyric = try? Data(contentsOf: URL(fileURLWithPath: lyricFilePath)) else { return nil }
        return TMEToneParser().parse(tone: tone, lyric: lyric)
    }

    public static func parseLyricData(lyricFileData: Data) -> LyricModel? {
        LrcParser().parseLyricData(data: lyricFileData)
    }
}

extension String {
    func textSubstring(startIndex: Int, length: Int) -> String {
        String(dropFirst(startIndex).prefix(length))
    }
}
extension LyricLineModel { var endTime: UInt { beginTime + duration } }
extension LyricToneModel { var endTime: UInt { beginTime + duration } }

enum Log {
    static func info(text: String, tag: String = "") {}
    static func errorText(text: String, tag: String = "") {}
    static func warning(text: String, tag: String = "") {}
}
