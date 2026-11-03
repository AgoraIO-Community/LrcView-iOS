import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public final class TMEScoringPreparation<Model> {
    public enum Status: Equatable {
        case requestingSongInfo, downloadingLyrics, lyricsDownloaded
        case downloadingPitch, pitchDownloaded, parsing
    }

    public enum PreparationError: Error, Equatable {
        case requestFailed, invalidSongInfo, invalidURL, downloadFailed, invalidFiles
        case timeout
    }

    public var onStatus: ((Status) -> Void)?
    public var onCompletion: ((Result<Model, PreparationError>) -> Void)?
    /// Opts into a separate lyrics-only result when pitch preparation fails.
    public var allowLyricsOnly = false
    /// Parses the downloaded LRC path. Returning nil produces an invalidFiles failure.
    public var parseLyrics: ((String) -> Model?)?
    /// Reports a lyrics-only model and the pitch error; onCompletion is not called.
    public var onLyricsOnly: ((Model, PreparationError) -> Void)?
    /// Seconds to wait for the song-info response.
    public var requestTimeout: TimeInterval = 15
    /// Maximum elapsed seconds for each resource download.
    public var downloadTimeout: TimeInterval = 30

    private let session: URLSession
    private let parseModel: (String, String) -> Model?
    private var parser = TMEParser()
    private var requestId: String?
    private var songId: String?
    private var generation = 0
    private var directory: URL?
    private var lyricTask: URLSessionDataTask?
    private var pitchTask: URLSessionDataTask?
    private var lyricPath: String?
    private var pitchPath: String?
    private var awaitingResponse = false
    private var pitchFailure: PreparationError?
    private var requestTimer: DispatchWorkItem?
    private var lyricTimer: DispatchWorkItem?
    private var pitchTimer: DispatchWorkItem?

    public init(session: URLSession = .shared,
         parseModel: @escaping (String, String) -> Model?) {
        self.session = session
        self.parseModel = parseModel
        parser.delegate = self
    }

    deinit {
        requestTimer?.cancel()
        lyricTimer?.cancel()
        pitchTimer?.cancel()
        lyricTask?.cancel()
        pitchTask?.cancel()
        if let directory = directory { try? FileManager.default.removeItem(at: directory) }
    }

    public func prepare(songId: String, sendRequest: (String) -> String?) {
        precondition(Thread.isMainThread)
        cancel()
        self.songId = songId
        let request: [String: Any] = [
            "vendorId": 2,
            "actionType": "song-info",
            "actionParameter": ["songIdListStr": songId]
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: request),
              let option = String(data: data, encoding: .utf8) else {
            finish(.failure(.requestFailed))
            return
        }
        let current = generation
        onStatus?(.requestingSongInfo)
        guard generation == current else { return }
        guard let id = sendRequest(option), !id.isEmpty else {
            guard generation == current else { return }
            finish(.failure(.requestFailed))
            return
        }
        guard generation == current else { return }
        requestId = id
        awaitingResponse = true
        let timer = DispatchWorkItem { [weak self] in
            guard let self = self, self.generation == current, self.awaitingResponse else { return }
            self.finish(.failure(.timeout))
        }
        requestTimer = timer
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, requestTimeout), execute: timer)
    }

    @discardableResult
    public func handleResponse(requestId: String, jsonOption: String,
                        httpCode: Int, response: String) -> Bool {
        precondition(Thread.isMainThread)
        guard requestId == self.requestId, awaitingResponse else { return false }
        awaitingResponse = false
        requestTimer?.cancel()
        requestTimer = nil
        parser.parse(requestId: requestId, jsonOption: jsonOption,
                     httpCode: httpCode, responseBody: response)
        return true
    }

    public func cancel() {
        precondition(Thread.isMainThread)
        parser.delegate = nil
        parser = TMEParser()
        parser.delegate = self
        generation += 1
        stopPendingWork()
        if let directory = directory { try? FileManager.default.removeItem(at: directory) }
        directory = nil
        lyricPath = nil
        pitchPath = nil
        pitchFailure = nil
    }

    private func stopPendingWork() {
        requestTimer?.cancel()
        lyricTimer?.cancel()
        pitchTimer?.cancel()
        requestTimer = nil
        lyricTimer = nil
        pitchTimer = nil
        lyricTask?.cancel()
        pitchTask?.cancel()
        lyricTask = nil
        pitchTask = nil
        songId = nil
        requestId = nil
        awaitingResponse = false
    }

    private func download(_ url: URL, name: String, generation: Int, lyric: Bool) {
        onStatus?(lyric ? .downloadingLyrics : .downloadingPitch)
        guard self.generation == generation else { return }
        var request = URLRequest(url: url)
        request.timeoutInterval = max(0.001, downloadTimeout)
        let task = session.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self = self, self.generation == generation,
                      let directory = self.directory,
                      (lyric ? self.lyricTask != nil : self.pitchTask != nil) else { return }
                self.clearDownload(lyric: lyric)
                guard error == nil, let data = data, !data.isEmpty,
                      let http = response as? HTTPURLResponse,
                      (200..<300).contains(http.statusCode) else {
                    let failure: PreparationError = (error as? URLError)?.code == .timedOut ? .timeout : .downloadFailed
                    self.downloadFailed(failure, lyric: lyric)
                    return
                }
                let path = directory.appendingPathComponent(name).path
                do {
                    try data.write(to: URL(fileURLWithPath: path), options: .atomic)
                } catch {
                    self.downloadFailed(.downloadFailed, lyric: lyric)
                    return
                }
                if lyric {
                    self.lyricPath = path
                    self.onStatus?(.lyricsDownloaded)
                } else {
                    self.pitchPath = path
                    self.onStatus?(.pitchDownloaded)
                }
                guard self.generation == generation else { return }
                self.parseDownloadedFiles(generation: generation)
            }
        }
        let timer = DispatchWorkItem { [weak self] in
            guard let self = self, self.generation == generation,
                  (lyric ? self.lyricTask != nil : self.pitchTask != nil) else { return }
            if lyric { self.lyricTask?.cancel() } else { self.pitchTask?.cancel() }
            self.clearDownload(lyric: lyric)
            self.downloadFailed(.timeout, lyric: lyric)
        }
        if lyric {
            lyricTask = task
            lyricTimer = timer
        } else {
            pitchTask = task
            pitchTimer = timer
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, downloadTimeout), execute: timer)
        task.resume()
    }

    private func clearDownload(lyric: Bool) {
        if lyric {
            lyricTimer?.cancel()
            lyricTimer = nil
            lyricTask = nil
        } else {
            pitchTimer?.cancel()
            pitchTimer = nil
            pitchTask = nil
        }
    }

    private func downloadFailed(_ error: PreparationError, lyric: Bool) {
        guard !lyric, allowLyricsOnly else {
            finish(.failure(error))
            return
        }
        pitchFailure = error
        parseDownloadedFiles(generation: generation)
    }

    private func parseDownloadedFiles(generation: Int) {
        guard let lyricPath = lyricPath else { return }
        if let error = pitchFailure {
            finishLyricsOnly(lyricPath: lyricPath, error: error, generation: generation)
            return
        }
        guard let pitchPath = pitchPath else { return }
        onStatus?(.parsing)
        guard self.generation == generation else { return }
        let model = parseModel(pitchPath, lyricPath)
        guard self.generation == generation else { return }
        if let model = model {
            finish(.success(model))
        } else if allowLyricsOnly {
            finishLyricsOnly(lyricPath: lyricPath, error: .invalidFiles,
                             generation: generation, emitStatus: false)
        } else {
            finish(.failure(.invalidFiles))
        }
    }

    private func finishLyricsOnly(lyricPath: String, error: PreparationError,
                                 generation: Int, emitStatus: Bool = true) {
        if emitStatus { onStatus?(.parsing) }
        guard self.generation == generation else { return }
        let model = parseLyrics?(lyricPath)
        guard self.generation == generation else { return }
        guard let model = model else {
            finish(.failure(.invalidFiles))
            return
        }
        let completion = onLyricsOnly
        self.generation += 1
        stopPendingWork()
        completion?(model, error)
    }

    private func finish(_ result: Result<Model, PreparationError>) {
        let completion = onCompletion
        if case .success = result {
            generation += 1
            stopPendingWork()
        } else {
            cancel()
        }
        completion?(result)
    }
}

extension TMEScoringPreparation: TMEParserDelegate {
    public func onSongInfo(_ requestId: String, result: TMESongInfoResult) {
        guard requestId == self.requestId, let songId = songId else { return }
        guard let detail = result.songList.first(where: { $0.songId == songId }),
              let lyric = detail.lrcList?.first(where: {
                  $0.type == "lrc" && !$0.url.isEmpty
              })?.url else {
            finish(.failure(.invalidSongInfo))
            return
        }
        // Keep the strict contract's missing-pitch error ahead of URL validation.
        let pitch = detail.pitchUrl ?? ""
        if pitch.isEmpty && !allowLyricsOnly {
            finish(.failure(.invalidSongInfo))
            return
        }
        guard let lyricURL = Self.resourceURL(lyric) else {
            finish(.failure(.invalidURL))
            return
        }
        let pitchURL = Self.resourceURL(pitch)
        if pitchURL == nil {
            let error: PreparationError = pitch.isEmpty ? .invalidSongInfo : .invalidURL
            guard allowLyricsOnly else {
                finish(.failure(error))
                return
            }
            pitchFailure = error
        }
        let directory = FileManager.default.temporaryDirectory
            .appendingPathComponent("tme-scoring-\(UUID().uuidString)", isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: false)
        } catch {
            finish(.failure(.downloadFailed))
            return
        }
        self.directory = directory
        let current = generation
        download(lyricURL, name: "song_lyric.lrc", generation: current, lyric: true)
        guard generation == current else { return }
        if let pitchURL = pitchURL {
            download(pitchURL, name: "song_pitch.json", generation: current, lyric: false)
        }
    }

    private static func resourceURL(_ value: String) -> URL? {
        guard let url = URL(string: value),
              ["https", "http"].contains(url.scheme?.lowercased() ?? ""),
              let host = url.host, !host.isEmpty else { return nil }
        return url
    }

    public func onParseError(_ requestId: String, jsonOption: String,
                      responseBody: String, error: TMEParseError) {
        guard requestId == self.requestId else { return }
        finish(.failure(.invalidSongInfo))
    }
}
