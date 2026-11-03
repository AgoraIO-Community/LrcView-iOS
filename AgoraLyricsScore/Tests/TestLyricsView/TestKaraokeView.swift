//
//  TestKaraokeView.swift
//  AgoraLyricsScore-Unit-Tests
//
//  Created by ZYP on 2023/9/26.
//

import XCTest
@testable import AgoraLyricsScore

final class TestKaraokeView: XCTestCase, KaraokeDelegate {
    var karaokeView: KaraokeView!
    let exp = XCTestExpectation(description: "test TestKaraokeView")

    func testExample() throws { /** 重现#CSD-59221、#CSD-60022 **/
        karaokeView = KaraokeView(frame: .init(x: 0, y: 0, width: 350, height: 400),loggers:[ConsoleLogger()])
        let url = URL(fileURLWithPath: Bundle.current.path(forResource: "testissue60022", ofType: "xml")!)
        let data = try! Data(contentsOf: url)
        guard let model = KaraokeView.parseLyricData(lyricFileData: data) else {
            XCTFail()
            return
        }
        karaokeView.delegate = self
        karaokeView.setLyricData(data: model, usingInternalScoring: true)
        for time: UInt in 0...1001000 {
            karaokeView.setProgress(progress: time)
        }
        sleep(1)
        karaokeView.reset()
        wait(for: [exp], timeout: 60 * 3)
    }
    
    func onKaraokeView(view: KaraokeView, didFinishLineWith model: LyricLineModel, score: Int, cumulativeScore: Int, lineIndex: Int, lineCount: Int) {
        exp.fulfill()
    }
    
}

final class TestKaraokeSeek: XCTestCase {
    func testSeekWithoutLoadedLyricsReturnsFalse() {
        let view = KaraokeView(frame: CGRect(x: 0, y: 0, width: 350, height: 400), loggers: [])
        XCTAssertFalse(view.seek(to: 1000))

        view.setLyricData(data: nil, usingInternalScoring: true)
        XCTAssertFalse(view.seek(to: 1000))
    }

    func testSeekAfterResetReturnsFalseWithoutConsultingDelegate() {
        let view = makeView()
        let delegate = SeekDelegate(acceptsSeek: true)
        view.delegate = delegate
        view.reset()

        XCTAssertFalse(view.seek(to: 1000))
        XCTAssertTrue(delegate.requestedPositions.isEmpty)
        XCTAssertTrue(delegate.committedPositions.isEmpty)
    }

    func testLiveConfigurationPreservesEarnedScoreAndPausedProgress() throws {
        let view = makeView()
        try earnScore(in: view)
        let machine: ScoringMachine = try stored("scoringMachine", in: view.scoringView)
        let oldTones: [ToneScoreModel] = try stored("toneScores", in: machine)

        view.setScoreLevel(level: 30)
        view.setScoreCompensationOffset(offset: 20)
        view.scoringView.hitScoreThreshold = 0.9
        view.scoringView.defaultPitchCursorX = 80
        view.scoringView.standardPitchStickViewHeight = 7
        view.scoringView.movingSpeedFactor = 210
        view.scoringView.viewHeight = 180
        view.refreshScoringConfiguration()
        try flush(view)

        XCTAssertEqual(machine.scoreLevel, 30)
        XCTAssertEqual(machine.scoreCompensationOffset, 20)
        XCTAssertEqual(machine.hitScoreThreshold, 0.9)
        XCTAssertEqual(machine.defaultPitchCursorX, 80)
        XCTAssertEqual(machine.standardPitchStickViewHeight, 7)
        XCTAssertEqual(machine.movingSpeedFactor, 210)
        XCTAssertEqual(try stored("canvasViewSize", in: machine) as CGSize,
                       CGSize(width: 350, height: 180))
        XCTAssertEqual(try stored("progress", in: machine) as UInt, 3100)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
        let newTones: [ToneScoreModel] = try stored("toneScores", in: machine)
        XCTAssertTrue(oldTones.first === newTones.first)
        XCTAssertEqual(newTones.first?.score, 100)

        view.setPitch(speakerPitch: 261.6255653005986, progressInMs: 3100)
        try flush(view)
        XCTAssertEqual(try XCTUnwrap(newTones.first?.scores.last), 48, accuracy: 0.001)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
    }

    func testLiveConfigurationUpdatesExternalScorerWithoutReplacingIt() throws {
        let view = makeView(usingInternalScoring: false)
        view.setProgress(progress: 3100)
        try flush(view)
        let machine: ScoringMachineEx = try stored("scoringMachine", in: view.scoringView)

        view.scoringView.hitScoreThreshold = 0.95
        view.scoringView.movingSpeedFactor = 190
        view.scoringView.viewHeight = 160
        view.layoutIfNeeded()
        try flush(view)

        let updated: ScoringMachineEx = try stored("scoringMachine", in: view.scoringView)
        XCTAssertTrue(machine === updated)
        XCTAssertEqual(machine.hitScoreThreshold, 0.95)
        XCTAssertEqual(machine.movingSpeedFactor, 190)
        XCTAssertEqual(try stored("canvasViewSize", in: machine) as CGSize,
                       CGSize(width: 350, height: 160))
        XCTAssertEqual(try stored("progress", in: machine) as UInt, 3100)
    }

    func testRejectedDragPreservesEarnedAndCurrentToneScores() throws {
        let view = makeView()
        let delegate = SeekDelegate(acceptsSeek: false)
        view.delegate = delegate
        try earnScore(in: view)
        let machine: ScoringMachine = try stored("scoringMachine", in: view.scoringView)
        let tonesBefore: [ToneScoreModel] = try stored("toneScores", in: machine)
        XCTAssertEqual(tonesBefore.first?.score, 100)

        view.onLyricsViewBegainDrag(view: view.lyricsView)
        view.onLyricsView(view: view.lyricsView, didDragTo: 1000)
        try flush(view)

        XCTAssertEqual(delegate.requestedPositions, [1000])
        XCTAssertEqual(delegate.scoreWhenAsked, 100)
        XCTAssertTrue(delegate.committedPositions.isEmpty)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
        let tonesAfter: [ToneScoreModel] = try stored("toneScores", in: machine)
        XCTAssertTrue(tonesBefore.first === tonesAfter.first)
        XCTAssertEqual(tonesAfter.first?.score, 100)
        XCTAssertFalse(try stored("isDragging", in: machine) as Bool)

        view.setProgress(progress: 4100)
        try flush(view)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 200)
    }

    func testRejectedDragRestoresLyricsWhilePlaybackIsPaused() throws {
        let view = makeView()
        let delegate = SeekDelegate(acceptsSeek: false)
        view.delegate = delegate
        try earnScore(in: view)
        let table: UITableView = try stored("tableView", in: view.lyricsView)
        view.lyricsView.scrollViewWillBeginDragging(table)
        table.setContentOffset(CGPoint(x: 0, y: table.contentOffset.y + 100), animated: false)

        view.onLyricsView(view: view.lyricsView, didDragTo: 1000)
        try flush(view)

        XCTAssertFalse(try stored("isDragging", in: view.lyricsView) as Bool)
        let middle = CGPoint(x: table.bounds.midX,
                             y: table.contentOffset.y + table.bounds.height / 2)
        XCTAssertEqual(table.indexPathForRow(at: middle)?.row, 1)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
    }

    func testAcceptedDragAsksBeforeClearingAndNotifiesAfterClearing() throws {
        let view = makeView()
        let delegate = SeekDelegate(acceptsSeek: true)
        view.delegate = delegate
        try earnScore(in: view)

        view.onLyricsViewBegainDrag(view: view.lyricsView)
        view.onLyricsView(view: view.lyricsView, didDragTo: 1000)
        try flush(view)

        XCTAssertEqual(delegate.requestedPositions, [1000])
        XCTAssertEqual(delegate.scoreWhenAsked, 100)
        XCTAssertEqual(delegate.committedPositions, [1000])
        XCTAssertEqual(delegate.scoreWhenCommitted, 0)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 0)
    }

    func testDelegateWithoutSeekDecisionKeepsExistingDragBehavior() throws {
        let view = makeView()
        let delegate = LegacyDelegate()
        view.delegate = delegate
        try earnScore(in: view)

        view.onLyricsViewBegainDrag(view: view.lyricsView)
        view.onLyricsView(view: view.lyricsView, didDragTo: 1000)
        try flush(view)

        XCTAssertEqual(delegate.committedPositions, [1000])
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 0)
    }

    func testProgrammaticSeekUsesSameDecisionAndPreservesScoreWhenRejected() throws {
        let view = makeView()
        let rejecting = SeekDelegate(acceptsSeek: false)
        view.delegate = rejecting
        try earnScore(in: view)

        XCTAssertFalse(view.seek(to: 1000))
        try flush(view)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
        XCTAssertTrue(rejecting.committedPositions.isEmpty)

        let accepting = SeekDelegate(acceptsSeek: true)
        view.delegate = accepting
        XCTAssertTrue(view.seek(to: 1000))
        XCTAssertEqual(accepting.requestedPositions, [1000])
        XCTAssertEqual(accepting.committedPositions, [1000])
        XCTAssertEqual(accepting.scoreWhenCommitted, 0)
    }

    func testRejectedDragRestoresLatestPlaybackProgress() throws {
        let view = makeView()
        let delegate = SeekDelegate(acceptsSeek: false)
        view.delegate = delegate
        try earnScore(in: view)
        view.onLyricsViewBegainDrag(view: view.lyricsView)
        view.setProgress(progress: 3500)

        view.onLyricsView(view: view.lyricsView, didDragTo: 1000)
        try flush(view)

        let machine: ScoringMachine = try stored("scoringMachine", in: view.scoringView)
        XCTAssertEqual(try stored("progress", in: machine) as UInt, 3500)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
    }

    func testRejectedDragResumesExternalScoring() throws {
        let view = makeView(usingInternalScoring: false)
        let delegate = SeekDelegate(acceptsSeek: false)
        view.delegate = delegate
        view.setProgress(progress: 3100)
        view.onLyricsViewBegainDrag(view: view.lyricsView)
        view.onLyricsView(view: view.lyricsView, didDragTo: 1000)
        view.setProgress(progress: 3500)
        try flush(view)

        let machine: ScoringMachineEx = try stored("scoringMachine", in: view.scoringView)
        XCTAssertFalse(try stored("isDragging", in: machine) as Bool)
        XCTAssertEqual(try stored("progress", in: machine) as UInt, 3500)
        XCTAssertTrue(delegate.committedPositions.isEmpty)
    }

    func testAcceptedForwardSeekDoesNotFinishTheSkippedLine() throws {
        let view = makeView()
        let delegate = SeekDelegate(acceptsSeek: true)
        view.delegate = delegate
        try earnScore(in: view)
        XCTAssertEqual(delegate.finishedLineIndices, [0])

        XCTAssertTrue(view.seek(to: 5000))
        try flush(view)

        XCTAssertEqual(delegate.finishedLineIndices, [0])
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
    }

    private func makeView(usingInternalScoring: Bool = true) -> KaraokeView {
        let view = KaraokeView(frame: CGRect(x: 0, y: 0, width: 350, height: 400), loggers: [])
        let lines = [1000, 3000, 5000].map { start -> LyricLineModel in
            let tone = LyricToneModel(beginTime: UInt(start), duration: 1000,
                                      word: "唱", pitch: 220, lang: .zh, pronounce: "")
            return LyricLineModel(beginTime: UInt(start), duration: 1000,
                                  content: "唱", tones: [tone])
        }
        let model = LyricModel(name: "seek test", singer: "", lyricsType: .xml,
                               lines: lines, preludeEndPosition: 1000,
                               duration: 6000, hasPitch: true)
        view.setLyricData(data: model, usingInternalScoring: usingInternalScoring)
        return view
    }

    private func earnScore(in view: KaraokeView) throws {
        view.setProgress(progress: 1100)
        view.setPitch(speakerPitch: 220, progressInMs: 1100)
        view.setProgress(progress: 2100)
        view.setProgress(progress: 3100)
        view.setPitch(speakerPitch: 220, progressInMs: 3100)
        try flush(view)
        XCTAssertEqual(view.scoringView.getCumulativeScore(), 100)
    }

    private func flush(_ view: KaraokeView) throws {
        let machine: ScoringMachineProtocol = try stored("scoringMachine", in: view.scoringView)
        let scoreQueue: DispatchQueue = try stored("queue", in: machine)
        scoreQueue.sync {}
        let lyricMachine: LyricMachine = try stored("lyricMachine", in: view.lyricsView)
        let lyricQueue: DispatchQueue = try stored("queue", in: lyricMachine)
        lyricQueue.sync {}
        let mainFlushed = expectation(description: "render queued lyric and scoring changes")
        DispatchQueue.main.async { mainFlushed.fulfill() }
        wait(for: [mainFlushed], timeout: 2)
    }

    private func stored<T>(_ name: String, in object: Any) throws -> T {
        try XCTUnwrap(Mirror(reflecting: object).children.first { $0.label == name }?.value as? T)
    }

    private class LegacyDelegate: NSObject, KaraokeDelegate {
        var committedPositions = [UInt]()
        var scoreWhenCommitted: Int?
        var finishedLineIndices = [Int]()

        func onKaraokeView(view: KaraokeView, didDragTo position: UInt) {
            committedPositions.append(position)
            scoreWhenCommitted = view.scoringView.getCumulativeScore()
        }

        func onKaraokeView(view: KaraokeView, didFinishLineWith model: LyricLineModel,
                          score: Int, cumulativeScore: Int, lineIndex: Int, lineCount: Int) {
            finishedLineIndices.append(lineIndex)
        }
    }

    private final class SeekDelegate: LegacyDelegate {
        let acceptsSeek: Bool
        var requestedPositions = [UInt]()
        var scoreWhenAsked: Int?

        init(acceptsSeek: Bool) {
            self.acceptsSeek = acceptsSeek
        }

        @objc func onKaraokeView(view: KaraokeView, shouldSeekTo position: UInt) -> Bool {
            requestedPositions.append(position)
            scoreWhenAsked = view.scoringView.getCumulativeScore()
            return acceptsSeek
        }
    }
}
