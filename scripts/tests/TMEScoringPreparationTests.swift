import Foundation
import AgoraLyricsScore
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private final class ResourceURLProtocol: URLProtocol {
    static var bodies = [String: Data]()
    static var delays = [String: TimeInterval]()
    static var hangingPaths = Set<String>()
    private var delivery: DispatchWorkItem?
    private static let lock = NSLock()
    private static var urls = [URL]()
    static var requestedURLs: [URL] {
        get { lock.lock(); defer { lock.unlock() }; return urls }
        set { lock.lock(); defer { lock.unlock() }; urls = newValue }
    }

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        guard let url = request.url else { return }
        Self.lock.lock()
        Self.urls.append(url)
        Self.lock.unlock()
        guard !Self.hangingPaths.contains(url.path) else { return }
        let data = Self.bodies[url.path]
        let delivery = DispatchWorkItem { [weak self] in
            guard let self = self else { return }
            if let data = data {
                let response = HTTPURLResponse(url: url, statusCode: 200,
                                               httpVersion: nil, headerFields: nil)!
                self.client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
                self.client?.urlProtocol(self, didLoad: data)
                self.client?.urlProtocolDidFinishLoading(self)
            } else {
                self.client?.urlProtocol(self, didFailWithError: URLError(.fileDoesNotExist))
            }
        }
        self.delivery = delivery
        DispatchQueue.main.asyncAfter(deadline: .now() + (Self.delays[url.path] ?? 0), execute: delivery)
    }

    override func stopLoading() { delivery?.cancel() }
}

@main
struct TMEScoringPreparationTests {
    static func main() throws {
        try testRequestContainsOriginalSongId()
        try testSelectsMatchingSongAndLRC()
        try testSkipsEmptyLRCUrl()
        try testMissingLRCFails()
        try testDownloadAndParsingFailures()
        testCancelDuringStatusStopsOtherDownloads()
        testCancelBeforeParsingSkipsModel()
        testCancelIgnoresLateResponse()
        testOldParserCallbackCannotAffectNewSongWithReusedRequestId()
        testLyricsOnlyMissingAndInvalidPitch()
        testLyricsOnlyDownloadFailureInBothOrders()
        testLyricsOnlyMergedParseFailure()
        testLyricsFailureStillFails()
        testStrictModeDoesNotFallback()
        testRequestTimeoutAndCancellation()
        testPitchAndLyricDownloadTimeouts()
        testNewGenerationSuppressesFallback()
        testResponseStopsRequestTimeoutAndKeepsMergedSuccess()
        testCancellationDuringLyricsOnlyParsing()
        print("TMEScoringPreparationTests passed")
    }

    private static func testRequestContainsOriginalSongId() throws {
        let preparation = TMEScoringPreparation<String>(parseModel: { _, _ in "model" })
        var submitted = ""
        preparation.prepare(songId: "tme-song-42") { json in
            submitted = json
            return "request-1"
        }

        let object = try JSONSerialization.jsonObject(with: Data(submitted.utf8))
        let request = try require(object as? [String: Any])
        precondition(request["vendorId"] as? Int == 2)
        precondition(request["actionType"] as? String == "song-info")
        let parameters = try require(request["actionParameter"] as? [String: String])
        precondition(parameters["songIdListStr"] == "tme-song-42")

        preparation.cancel()
    }

    private static func testSelectsMatchingSongAndLRC() throws {
        ResourceURLProtocol.bodies = [
            "/pitch": Data("[{\"st\":\"1000\",\"d\":\"200\",\"p\":\"54\"}]".utf8),
            "/lyric": Data("[00:01.00]唱句".utf8)
        ]
        ResourceURLProtocol.requestedURLs = []
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [ResourceURLProtocol.self]
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }

        var localPaths = [String]()
        let preparation = TMEScoringPreparation<String>(session: session) { pitchPath, lyricPath in
            localPaths = [pitchPath, lyricPath]
            precondition((try? String(contentsOfFile: pitchPath))?.contains("1000") == true)
            precondition((try? String(contentsOfFile: lyricPath)) == "[00:01.00]唱句")
            return "parsed"
        }
        var statuses = [TMEScoringPreparation<String>.Status]()
        var result: Result<String, TMEScoringPreparation<String>.PreparationError>?
        preparation.onStatus = { statuses.append($0) }
        preparation.onCompletion = { result = $0 }
        var requestOption = ""
        preparation.prepare(songId: "wanted") { json in
            requestOption = json
            return "info-request"
        }
        let response = #"{"code":0,"data":{"songList":[{"songId":"other","songName":"别首","pitchUrl":"https://example.test/wrong","lrcList":[]},{"songId":"wanted","songName":"目标","pitchUrl":"https://example.test/pitch?signature=a","lrcList":[{"type":"krc","url":"https://example.test/wrong"},{"type":"lrc","url":"https://example.test/lyric?signature=b"}]}]}}"#
        precondition(preparation.handleResponse(requestId: "info-request", jsonOption: requestOption,
                                            httpCode: 200, response: response))
        waitUntil { result != nil }
        let model = try result?.get()
        precondition(model == "parsed")
        precondition(statuses.contains(.downloadingLyrics))
        precondition(statuses.contains(.lyricsDownloaded))
        precondition(statuses.contains(.downloadingPitch))
        precondition(statuses.contains(.pitchDownloaded))
        precondition(ResourceURLProtocol.requestedURLs.map(\.path).sorted() == ["/lyric", "/pitch"])
        precondition(ResourceURLProtocol.requestedURLs.allSatisfy { $0.query?.hasPrefix("signature=") == true })
        precondition(localPaths.count == 2)
        preparation.cancel()
    }

    private static func testMissingLRCFails() throws {
        let preparation = TMEScoringPreparation<String>(parseModel: { _, _ in "model" })
        var result: Result<String, TMEScoringPreparation<String>.PreparationError>?
        preparation.onCompletion = { result = $0 }
        preparation.prepare(songId: "wanted") { _ in "request-missing" }
        let response = #"{"code":0,"data":{"songList":[{"songId":"wanted","songName":"test","pitchUrl":"https://example.test/pitch","lrcList":[{"type":"krc","url":"https://example.test/krc"}]}]}}"#
        precondition(preparation.handleResponse(requestId: "request-missing",
                                            jsonOption: infoOption, httpCode: 200, response: response))
        waitUntil { result != nil }
        guard case .failure(.invalidSongInfo) = result else { preconditionFailure("expected invalid song info") }
    }

    private static func testSkipsEmptyLRCUrl() throws {
        ResourceURLProtocol.bodies = [
            "/pitch": Data("pitch".utf8),
            "/lyric": Data("lyric".utf8)
        ]
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [ResourceURLProtocol.self]
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }

        let preparation = TMEScoringPreparation<String>(session: session) { _, _ in "parsed" }
        var result: Result<String, TMEScoringPreparation<String>.PreparationError>?
        preparation.onCompletion = { result = $0 }
        preparation.prepare(songId: "wanted") { _ in "request-empty-lrc" }
        let response = #"{"code":0,"data":{"songList":[{"songId":"wanted","songName":"test","pitchUrl":"https://example.test/pitch","lrcList":[{"type":"lrc","url":""},{"type":"lrc","url":"https://example.test/lyric"}]}]}}"#
        precondition(preparation.handleResponse(requestId: "request-empty-lrc",
                                            jsonOption: infoOption, httpCode: 200, response: response))
        waitUntil { result != nil }
        precondition((try? result?.get()) == "parsed", "must select the nonempty LRC URL")
        preparation.cancel()
    }

    private static func testDownloadAndParsingFailures() throws {
        ResourceURLProtocol.bodies = ["/pitch": Data("valid".utf8)]
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [ResourceURLProtocol.self]
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }
        let response = #"{"code":0,"data":{"songList":[{"songId":"wanted","songName":"test","pitchUrl":"https://example.test/pitch","lrcList":[{"type":"lrc","url":"https://example.test/lyric"}]}]}}"#

        let preparation = TMEScoringPreparation<String>(session: session) { _, _ in "ok" }
        var completions = [Result<String, TMEScoringPreparation<String>.PreparationError>]()
        preparation.onCompletion = { completions.append($0) }
        preparation.prepare(songId: "wanted") { _ in "request-failure" }
        precondition(preparation.handleResponse(requestId: "request-failure", jsonOption: infoOption,
                                            httpCode: 200, response: response))
        waitUntil { !completions.isEmpty }
        guard case .failure(.downloadFailed) = completions[0] else { preconditionFailure("download should fail") }
        RunLoop.main.run(until: Date().addingTimeInterval(0.1))
        precondition(completions.count == 1)

        ResourceURLProtocol.bodies["/lyric"] = Data("valid".utf8)
        let invalidModel = TMEScoringPreparation<String>(session: session) { _, _ in nil }
        var invalidResult: Result<String, TMEScoringPreparation<String>.PreparationError>?
        invalidModel.onCompletion = { invalidResult = $0 }
        invalidModel.prepare(songId: "wanted") { _ in "request-invalid-model" }
        precondition(invalidModel.handleResponse(requestId: "request-invalid-model",
                                               jsonOption: infoOption, httpCode: 200, response: response))
        waitUntil { invalidResult != nil }
        guard case .failure(.invalidFiles) = invalidResult else { preconditionFailure("model should fail") }
    }

    private static func testCancelIgnoresLateResponse() {
        let preparation = TMEScoringPreparation<String>(parseModel: { _, _ in "model" })
        var completions = 0
        preparation.onCompletion = { _ in completions += 1 }
        preparation.prepare(songId: "wanted") { _ in "cancelled" }
        preparation.cancel()
        precondition(!preparation.handleResponse(requestId: "cancelled", jsonOption: infoOption,
                                             httpCode: 200, response: "{}"))
        RunLoop.main.run(until: Date().addingTimeInterval(0.1))
        precondition(completions == 0)
    }

    private static func testCancelDuringStatusStopsOtherDownloads() {
        ResourceURLProtocol.requestedURLs = []
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [ResourceURLProtocol.self]
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }

        let preparation = TMEScoringPreparation<String>(session: session) { _, _ in "parsed" }
        var statuses = [TMEScoringPreparation<String>.Status]()
        var completions = 0
        preparation.onStatus = { status in
            statuses.append(status)
            if status == .downloadingLyrics { preparation.cancel() }
        }
        preparation.onCompletion = { _ in completions += 1 }
        preparation.prepare(songId: "wanted") { _ in "request-cancel-on-status" }
        let response = #"{"code":0,"data":{"songList":[{"songId":"wanted","songName":"test","pitchUrl":"https://example.test/pitch","lrcList":[{"type":"lrc","url":"https://example.test/lyric"}]}]}}"#
        precondition(preparation.handleResponse(requestId: "request-cancel-on-status",
                                            jsonOption: infoOption, httpCode: 200, response: response))
        waitUntil { statuses.contains(.downloadingLyrics) }
        RunLoop.main.run(until: Date().addingTimeInterval(0.1))
        precondition(statuses == [.requestingSongInfo, .downloadingLyrics],
                     "cancellation must stop further status updates")
        precondition(completions == 0)
    }

    private static func testCancelBeforeParsingSkipsModel() {
        ResourceURLProtocol.bodies = [
            "/pitch": Data("pitch".utf8),
            "/lyric": Data("lyric".utf8)
        ]
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [ResourceURLProtocol.self]
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }

        var parses = 0
        var completions = 0
        var cancelled = false
        let preparation = TMEScoringPreparation<String>(session: session) { _, _ in
            parses += 1
            return "parsed"
        }
        preparation.onStatus = { status in
            if status == .parsing {
                preparation.cancel()
                cancelled = true
            }
        }
        preparation.onCompletion = { _ in completions += 1 }
        preparation.prepare(songId: "wanted") { _ in "request-cancel-before-parse" }
        let response = #"{"code":0,"data":{"songList":[{"songId":"wanted","songName":"test","pitchUrl":"https://example.test/pitch","lrcList":[{"type":"lrc","url":"https://example.test/lyric"}]}]}}"#
        precondition(preparation.handleResponse(requestId: "request-cancel-before-parse",
                                            jsonOption: infoOption, httpCode: 200, response: response))
        waitUntil { cancelled }
        precondition(parses == 0 && completions == 0,
                     "cancelled session must not parse deleted files or complete")
    }

    private static func testOldParserCallbackCannotAffectNewSongWithReusedRequestId() {
        let preparation = TMEScoringPreparation<String>(parseModel: { _, _ in "model" })
        var completions = 0
        preparation.onCompletion = { _ in completions += 1 }
        preparation.prepare(songId: "old") { _ in "reused-id" }
        precondition(preparation.handleResponse(requestId: "reused-id", jsonOption: infoOption,
                                            httpCode: 500, response: "{}"))
        preparation.cancel()
        preparation.prepare(songId: "new") { _ in "reused-id" }
        RunLoop.main.run(until: Date().addingTimeInterval(0.1))
        precondition(completions == 0, "old parser callback must not fail a new song")
        preparation.cancel()
    }

    private static let infoOption = #"{"vendorId":2,"actionType":"song-info","actionParameter":{"songIdListStr":"wanted"}}"#

    private typealias Preparation = TMEScoringPreparation<String>

    private static func makeSession() -> URLSession {
        ResourceURLProtocol.bodies = ["/lyric": Data("[00:01.00]唱句".utf8),
                                      "/pitch": Data("pitch".utf8)]
        ResourceURLProtocol.delays = [:]
        ResourceURLProtocol.hangingPaths = []
        ResourceURLProtocol.requestedURLs = []
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [ResourceURLProtocol.self]
        return URLSession(configuration: configuration)
    }

    private static func respond(_ preparation: Preparation, pitch: String? = "https://example.test/pitch?token=p",
                                requestId: String = "fallback-request") {
        let detail: [String: Any] = ["songId": "wanted", "songName": "test",
                                    "pitchUrl": pitch as Any? ?? NSNull(),
                                    "lrcList": [["type": "lrc", "url": "https://example.test/lyric?token=l"]]]
        let data = try! JSONSerialization.data(withJSONObject: ["code": 0, "data": ["songList": [detail]]])
        precondition(preparation.handleResponse(requestId: requestId, jsonOption: infoOption,
                                               httpCode: 200, response: String(data: data, encoding: .utf8)!))
    }

    private static func enableFallback(_ preparation: Preparation) {
        preparation.allowLyricsOnly = true
        preparation.parseLyrics = { path in
            precondition((try? String(contentsOfFile: path)) == "[00:01.00]唱句")
            return "lyrics-only"
        }
    }

    private static func testLyricsOnlyMissingAndInvalidPitch() {
        for (pitch, expected) in [(nil, Preparation.PreparationError.invalidSongInfo),
                                  ("", .invalidSongInfo), ("file:///pitch", .invalidURL)] {
            let session = makeSession()
            defer { session.invalidateAndCancel() }
            let preparation = Preparation(session: session) { _, _ in preconditionFailure("missing pitch must not merge") }
            enableFallback(preparation)
            var errors = [Preparation.PreparationError]()
            var completions = 0
            var lyricPath = ""
            preparation.parseLyrics = { path in lyricPath = path; return "lyrics-only" }
            preparation.onLyricsOnly = { model, error in precondition(model == "lyrics-only"); errors.append(error) }
            preparation.onCompletion = { _ in completions += 1 }
            preparation.prepare(songId: "wanted") { _ in "fallback-request" }
            respond(preparation, pitch: pitch)
            waitUntil { !errors.isEmpty }
            RunLoop.main.run(until: Date().addingTimeInterval(0.05))
            precondition(errors == [expected] && completions == 0)
            precondition(ResourceURLProtocol.requestedURLs.map(\.path) == ["/lyric"])
            precondition(ResourceURLProtocol.requestedURLs.first?.query == "token=l")
            precondition(FileManager.default.fileExists(atPath: lyricPath))
            preparation.cancel()
            precondition(!FileManager.default.fileExists(atPath: lyricPath))
        }
    }

    private static func testLyricsOnlyDownloadFailureInBothOrders() {
        for lyricsFirst in [true, false] {
            let session = makeSession()
            defer { session.invalidateAndCancel() }
            ResourceURLProtocol.bodies.removeValue(forKey: "/pitch")
            ResourceURLProtocol.delays[lyricsFirst ? "/pitch" : "/lyric"] = 0.06
            let preparation = Preparation(session: session) { _, _ in preconditionFailure("failed pitch must not merge") }
            enableFallback(preparation)
            var errors = [Preparation.PreparationError]()
            var completions = 0
            preparation.onLyricsOnly = { _, error in errors.append(error) }
            preparation.onCompletion = { _ in completions += 1 }
            preparation.prepare(songId: "wanted") { _ in "fallback-request" }
            respond(preparation)
            waitUntil { !errors.isEmpty }
            RunLoop.main.run(until: Date().addingTimeInterval(0.08))
            precondition(errors == [.downloadFailed] && completions == 0,
                         "pitch failure must preserve pending or completed lyrics and finish once")
            preparation.cancel()
        }
    }

    private static func testLyricsOnlyMergedParseFailure() {
        let session = makeSession()
        defer { session.invalidateAndCancel() }
        let preparation = Preparation(session: session) { _, _ in nil }
        enableFallback(preparation)
        var errors = [Preparation.PreparationError]()
        preparation.onLyricsOnly = { _, error in errors.append(error) }
        preparation.onCompletion = { _ in preconditionFailure("fallback must have its own completion") }
        preparation.prepare(songId: "wanted") { _ in "fallback-request" }
        respond(preparation)
        waitUntil { !errors.isEmpty }
        precondition(errors == [.invalidFiles])
        preparation.cancel()
    }

    private static func testLyricsFailureStillFails() {
        for failedDownload in [false, true] {
            let session = makeSession()
            defer { session.invalidateAndCancel() }
            if failedDownload { ResourceURLProtocol.bodies.removeValue(forKey: "/lyric") }
            let preparation = Preparation(session: session) { _, _ in nil }
            enableFallback(preparation)
            if !failedDownload { preparation.parseLyrics = { _ in nil } }
            var result: Result<String, Preparation.PreparationError>?
            preparation.onCompletion = { result = $0 }
            preparation.onLyricsOnly = { _, _ in preconditionFailure("invalid lyrics must fail") }
            preparation.prepare(songId: "wanted") { _ in "fallback-request" }
            respond(preparation, pitch: nil)
            waitUntil { result != nil }
            if failedDownload {
                guard case .failure(.downloadFailed) = result else { preconditionFailure("lyric download must fail") }
            } else {
                guard case .failure(.invalidFiles) = result else { preconditionFailure("lyric parse must fail") }
            }
        }
    }

    private static func testStrictModeDoesNotFallback() {
        for pitch in [nil, "https://example.test/pitch"] {
            let session = makeSession()
            defer { session.invalidateAndCancel() }
            ResourceURLProtocol.bodies.removeValue(forKey: "/pitch")
            let preparation = Preparation(session: session) { _, _ in nil }
            precondition(!preparation.allowLyricsOnly)
            preparation.parseLyrics = { _ in preconditionFailure("strict mode must not parse lyrics alone") }
            preparation.onLyricsOnly = { _, _ in preconditionFailure("strict mode must not fall back") }
            var result: Result<String, Preparation.PreparationError>?
            preparation.onCompletion = { result = $0 }
            preparation.prepare(songId: "wanted") { _ in "fallback-request" }
            respond(preparation, pitch: pitch)
            waitUntil { result != nil }
            let expected: Preparation.PreparationError = pitch == nil ? .invalidSongInfo : .downloadFailed
            guard case let .failure(error) = result else { preconditionFailure("strict mode must fail") }
            precondition(error == expected)
        }
    }

    private static func testRequestTimeoutAndCancellation() {
        let preparation = Preparation { _, _ in "model" }
        preparation.requestTimeout = 0.04
        var errors = [Preparation.PreparationError]()
        preparation.onCompletion = { result in
            guard case let .failure(error) = result else { preconditionFailure("request must time out") }
            errors.append(error)
        }
        preparation.prepare(songId: "wanted") { _ in "never-answered" }
        waitUntil { !errors.isEmpty }
        precondition(errors == [.timeout])
        precondition(!preparation.handleResponse(requestId: "never-answered", jsonOption: infoOption,
                                                httpCode: 200, response: "{}"))
        preparation.prepare(songId: "wanted") { _ in "cancel-timeout" }
        preparation.cancel()
        RunLoop.main.run(until: Date().addingTimeInterval(0.08))
        precondition(errors == [.timeout], "cancelled request timer must not finish again")
    }

    private static func testPitchAndLyricDownloadTimeouts() {
        for hangingPath in ["/pitch", "/lyric"] {
            let session = makeSession()
            defer { session.invalidateAndCancel() }
            ResourceURLProtocol.hangingPaths = [hangingPath]
            let preparation = Preparation(session: session) { _, _ in "merged" }
            enableFallback(preparation)
            preparation.downloadTimeout = 0.06
            var errors = [Preparation.PreparationError]()
            var fallbackCount = 0
            preparation.onLyricsOnly = { _, error in fallbackCount += 1; errors.append(error) }
            preparation.onCompletion = { result in
                guard case let .failure(error) = result else { preconditionFailure("lyric timeout must fail") }
                errors.append(error)
            }
            preparation.prepare(songId: "wanted") { _ in "fallback-request" }
            respond(preparation)
            waitUntil { !errors.isEmpty }
            RunLoop.main.run(until: Date().addingTimeInterval(0.08))
            precondition(errors == [.timeout])
            precondition(fallbackCount == (hangingPath == "/pitch" ? 1 : 0))
            preparation.cancel()
        }
    }

    private static func testNewGenerationSuppressesFallback() {
        let session = makeSession()
        defer { session.invalidateAndCancel() }
        ResourceURLProtocol.delays["/lyric"] = 0.06
        ResourceURLProtocol.bodies.removeValue(forKey: "/pitch")
        let preparation = Preparation(session: session) { _, _ in "model" }
        enableFallback(preparation)
        preparation.requestTimeout = 0.04
        var callbacks = 0
        preparation.onCompletion = { _ in callbacks += 1 }
        preparation.onLyricsOnly = { _, _ in callbacks += 1 }
        preparation.prepare(songId: "wanted") { _ in "fallback-request" }
        respond(preparation)
        waitUntil { ResourceURLProtocol.requestedURLs.count == 2 }
        preparation.prepare(songId: "new") { _ in "new-request" }
        preparation.cancel()
        RunLoop.main.run(until: Date().addingTimeInterval(0.12))
        precondition(callbacks == 0, "old downloads and timers must not complete a new generation")
    }

    private static func testResponseStopsRequestTimeoutAndKeepsMergedSuccess() {
        let session = makeSession()
        defer { session.invalidateAndCancel() }
        ResourceURLProtocol.delays = ["/lyric": 0.08, "/pitch": 0.08]
        let preparation = Preparation(session: session) { _, _ in "merged" }
        enableFallback(preparation)
        preparation.requestTimeout = 0.03
        preparation.downloadTimeout = 1
        preparation.parseLyrics = { _ in preconditionFailure("valid pitch must retain merged parsing") }
        preparation.onLyricsOnly = { _, _ in preconditionFailure("valid pitch must retain strict success") }
        var models = [String]()
        preparation.onCompletion = { result in
            guard case let .success(model) = result else { preconditionFailure("answered request must not time out during downloads") }
            models.append(model)
        }
        preparation.prepare(songId: "wanted") { _ in "fallback-request" }
        respond(preparation)
        waitUntil { !models.isEmpty }
        precondition(models == ["merged"])
        preparation.cancel()
    }

    private static func testCancellationDuringLyricsOnlyParsing() {
        for cancelInParser in [false, true] {
            let session = makeSession()
            defer { session.invalidateAndCancel() }
            let preparation = Preparation(session: session) { _, _ in "model" }
            enableFallback(preparation)
            var cancelled = false
            var lyricPath = ""
            if cancelInParser {
                preparation.parseLyrics = { path in
                    lyricPath = path
                    preparation.cancel()
                    cancelled = true
                    return "discarded"
                }
            } else {
                preparation.parseLyrics = { _ in preconditionFailure("cancelled parsing status must suppress parser") }
                preparation.onStatus = { status in
                    if status == .parsing { preparation.cancel(); cancelled = true }
                }
            }
            preparation.onCompletion = { _ in preconditionFailure("cancelled fallback must not complete") }
            preparation.onLyricsOnly = { _, _ in preconditionFailure("cancelled fallback must not complete") }
            preparation.prepare(songId: "wanted") { _ in "fallback-request" }
            respond(preparation, pitch: nil)
            waitUntil { cancelled }
            RunLoop.main.run(until: Date().addingTimeInterval(0.05))
            if cancelInParser { precondition(!FileManager.default.fileExists(atPath: lyricPath)) }
            // Break the test callback's capture of the preparation object.
            preparation.onStatus = nil
            preparation.parseLyrics = nil
        }
    }

    private static func waitUntil(_ done: () -> Bool) {
        let deadline = Date().addingTimeInterval(5)
        while !done() && Date() < deadline {
            RunLoop.main.run(until: Date().addingTimeInterval(0.01))
        }
        precondition(done(), "preparation timed out")
    }

    private static func require<T>(_ value: T?) throws -> T {
        guard let value = value else { throw NSError(domain: "TMEScoringPreparationTests", code: 1) }
        return value
    }
}
