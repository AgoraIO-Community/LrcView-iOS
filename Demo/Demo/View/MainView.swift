//
//  MainView.swift
//  Demo
//
//  Created by ZYP on 2024/4/23.
//

import UIKit
import AgoraLyricsScore
import ScoreEffectUI

extension MainView {
    enum Action {
        case skip
        case pause
        case set
        case change
        case quick
        case changePlayMode
    }
}

protocol MainViewDelegate: NSObjectProtocol {
    func mainView(_ mainView: MainView, onAction: MainView.Action)
}

class MainView: UIView {
    weak var delegate: MainViewDelegate?
    private let karaokePanel = KaraokePanelView(frame: .zero)
    var karaokeView: KaraokeView { karaokePanel.karaokeView }
    var lineScoreView: LineScoreView { karaokePanel.lineScoreView }
    var gradeView: GradeView { karaokePanel.gradeView }
    var incentiveView: IncentiveView { karaokePanel.incentiveView }
    private let skipButton = UIButton()
    private let setButton = UIButton()
    private let quickButton = UIButton()
    private let changeButton = UIButton()
    private let pauseButton = UIButton()
    private let changePlayModeButton = UIButton()
    private let scrollView = UIScrollView()
    private let contentView = UIStackView()
    private let titleLabel = UILabel()
    private let statusLabel = UILabel()
    private let resourceLabel = UILabel()
    private let positionLabel = UILabel()
    private let lyricsSwitch = UISwitch()
    private let scoringSwitch = UISwitch()
    private let consoleView = ConsoleView()
    var onToggleLyrics: ((Bool) -> Void)?
    var onToggleScoring: ((Bool) -> Void)?
    
    override init(frame: CGRect) {
        super.init(frame: frame)
        setupUI()
        commonInit()
    }
    
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }
    
    func setupUI() {
        karaokeView.lyricsView.draggable = true

        skipButton.setTitle("跳过前奏", for: .normal)
        changeButton.setTitle("下一首", for: .normal)
        quickButton.setTitle("播放", for: .normal)
        pauseButton.setTitle("继续", for: .normal)
        changePlayModeButton.setTitle("原唱：关", for: .normal)

        backgroundColor = .black
        scrollView.alwaysBounceVertical = true
        addSubview(scrollView)
        scrollView.addSubview(contentView)
        contentView.axis = .vertical
        contentView.spacing = 16
        contentView.isLayoutMarginsRelativeArrangement = true
        contentView.directionalLayoutMargins = .init(top: 0, leading: 16, bottom: 24, trailing: 16)
        [scrollView, contentView].forEach { $0.translatesAutoresizingMaskIntoConstraints = false }
        NSLayoutConstraint.activate([
            scrollView.leadingAnchor.constraint(equalTo: safeAreaLayoutGuide.leadingAnchor),
            scrollView.trailingAnchor.constraint(equalTo: safeAreaLayoutGuide.trailingAnchor),
            scrollView.topAnchor.constraint(equalTo: safeAreaLayoutGuide.topAnchor),
            scrollView.bottomAnchor.constraint(equalTo: safeAreaLayoutGuide.bottomAnchor),
            contentView.leadingAnchor.constraint(equalTo: scrollView.contentLayoutGuide.leadingAnchor),
            contentView.trailingAnchor.constraint(equalTo: scrollView.contentLayoutGuide.trailingAnchor),
            contentView.topAnchor.constraint(equalTo: scrollView.contentLayoutGuide.topAnchor),
            contentView.bottomAnchor.constraint(equalTo: scrollView.contentLayoutGuide.bottomAnchor),
            contentView.widthAnchor.constraint(equalTo: scrollView.frameLayoutGuide.widthAnchor)
        ])

        contentView.addArrangedSubview(karaokePanel)
        karaokePanel.heightAnchor.constraint(equalToConstant: KaraokePanelView.height).isActive = true
        titleLabel.font = .preferredFont(forTextStyle: .headline)
        statusLabel.font = .preferredFont(forTextStyle: .subheadline)
        resourceLabel.font = .preferredFont(forTextStyle: .footnote)
        positionLabel.font = .monospacedDigitSystemFont(ofSize: 14, weight: .regular)
        positionLabel.text = "00:00"
        for label in [titleLabel, statusLabel, resourceLabel, positionLabel] {
            label.textColor = .white
            label.numberOfLines = 0
            label.lineBreakMode = .byWordWrapping
            label.adjustsFontForContentSizeCategory = true
            contentView.addArrangedSubview(label)
        }

        for button in [quickButton, pauseButton, changeButton, skipButton, changePlayModeButton] {
            button.backgroundColor = UIColor(red: 0.63, green: 0.13, blue: 0.28, alpha: 1)
            button.layer.cornerRadius = 8
            button.titleLabel?.font = .systemFont(ofSize: 15, weight: .medium)
            button.titleLabel?.adjustsFontSizeToFitWidth = true
            button.titleLabel?.minimumScaleFactor = 0.75
            button.setTitleColor(UIColor.white.withAlphaComponent(0.35), for: .disabled)
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        }
        contentView.addArrangedSubview(controlRow([quickButton, pauseButton, changeButton]))
        contentView.addArrangedSubview(controlRow([skipButton, changePlayModeButton]))
        contentView.addArrangedSubview(toggleRow(title: "歌词", control: lyricsSwitch))
        contentView.addArrangedSubview(toggleRow(title: "评分", control: scoringSwitch))
        contentView.addArrangedSubview(consoleView)
        consoleView.isHidden = true
        setToggles(lyrics: true, scoring: true)
        titleLabel.text = "请选择歌曲"
        statusLabel.text = "选择歌曲后开始演唱"
    }

    private func controlRow(_ buttons: [UIButton]) -> UIStackView {
        let row = UIStackView(arrangedSubviews: buttons)
        row.axis = .horizontal
        row.spacing = 10
        row.distribution = .fillEqually
        return row
    }

    private func toggleRow(title: String, control: UISwitch) -> UIStackView {
        let label = UILabel()
        label.text = title
        label.textColor = .white
        label.font = .preferredFont(forTextStyle: .body)
        let row = UIStackView(arrangedSubviews: [label, control])
        row.axis = .horizontal
        row.alignment = .center
        control.accessibilityLabel = title
        return row
    }

    func render(title: String, status: String, playing: Bool, ready: Bool,
                selected: Bool, original: Bool, preparing: Bool = false) {
        titleLabel.text = title
        statusLabel.text = status
        quickButton.setTitle(ready || preparing ? "停止" : "播放", for: .normal)
        quickButton.isEnabled = selected
        pauseButton.setTitle(playing ? "暂停" : "继续", for: .normal)
        pauseButton.isEnabled = ready
        skipButton.isEnabled = ready
        changePlayModeButton.isEnabled = ready
        changePlayModeButton.setTitle(original ? "原唱：开" : "原唱：关", for: .normal)
    }

    func setResource(_ text: String) {
        resourceLabel.text = text
        resourceLabel.isHidden = text.isEmpty
    }

    func setPlaybackPosition(_ milliseconds: UInt) {
        let seconds = milliseconds / 1000
        positionLabel.text = String(format: "%02d:%02d", Int(seconds / 60), Int(seconds % 60))
        positionLabel.accessibilityLabel = "播放进度 \(positionLabel.text ?? "")"
    }

    func setToggles(lyrics: Bool, scoring: Bool) {
        lyricsSwitch.setOn(lyrics, animated: false)
        scoringSwitch.setOn(scoring, animated: false)
    }
    
    func commonInit() {
        skipButton.addTarget(self, action: #selector(buttonTap(_:)), for: .touchUpInside)
        setButton.addTarget(self, action: #selector(buttonTap(_:)), for: .touchUpInside)
        changeButton.addTarget(self, action: #selector(buttonTap(_:)), for: .touchUpInside)
        quickButton.addTarget(self, action: #selector(buttonTap(_:)), for: .touchUpInside)
        pauseButton.addTarget(self, action: #selector(buttonTap(_:)), for: .touchUpInside)
        changePlayModeButton.addTarget(self, action: #selector(buttonTap(_:)), for: .touchUpInside)
        lyricsSwitch.addTarget(self, action: #selector(toggleChanged(_:)), for: .valueChanged)
        scoringSwitch.addTarget(self, action: #selector(toggleChanged(_:)), for: .valueChanged)
    }

    @objc private func toggleChanged(_ sender: UISwitch) {
        if sender === lyricsSwitch { onToggleLyrics?(sender.isOn) }
        if sender === scoringSwitch { onToggleScoring?(sender.isOn) }
    }
    
    func updateView(param: Param) {
        karaokeView.backgroundImage = param.karaoke.backgroundImage
        karaokeView.scoringEnabled = param.karaoke.scoringEnabled
        karaokeView.spacing = param.karaoke.spacing
        karaokeView.setScoreLevel(level: param.karaoke.scoreLevel)
        karaokeView.setScoreCompensationOffset(offset: param.karaoke.scoreCompensationOffset)
        
        karaokeView.lyricsView.lyricLineSpacing = param.lyric.lyricLineSpacing
        karaokeView.lyricsView.noLyricTipsColor = param.lyric.noLyricTipsColor
        karaokeView.lyricsView.noLyricTipsText = param.lyric.noLyricTipsText
        karaokeView.lyricsView.noLyricTipsFont = param.lyric.noLyricTipsFont
        karaokeView.lyricsView.activeLineUpcomingFontSize = param.lyric.activeLineUpcomingFontSize
        karaokeView.lyricsView.inactiveLineTextColor = param.lyric.inactiveLineTextColor
        karaokeView.lyricsView.activeLineUpcomingTextColor = param.lyric.activeLineUpcomingTextColor
        karaokeView.lyricsView.activeLinePlayedTextColor = param.lyric.activeLinePlayedTextColor
        karaokeView.lyricsView.waitingViewHidden = param.lyric.waitingViewHidden
        karaokeView.lyricsView.inactiveLineFontSize = param.lyric.inactiveLineFontSize
        karaokeView.lyricsView.firstToneHintViewStyle.backgroundColor = param.lyric.firstToneHintViewStyle.backgroundColor
        karaokeView.lyricsView.firstToneHintViewStyle.size = param.lyric.firstToneHintViewStyle.size
        karaokeView.lyricsView.firstToneHintViewStyle.bottomMargin = param.lyric.firstToneHintViewStyle.bottomMargin
        karaokeView.lyricsView.draggable = param.lyric.draggable
        karaokeView.setScoreLevel(level: param.karaoke.scoreLevel)
        karaokeView.setScoreCompensationOffset(offset: param.karaoke.scoreCompensationOffset)
        karaokeView.scoringView.particleEffectHidden = param.scoring.particleEffectHidden
        karaokeView.scoringView.emitterImages = param.scoring.emitterImages
        karaokeView.scoringView.standardPitchStickViewHighlightColor = param.scoring.standardPitchStickViewHighlightColor
        karaokeView.scoringView.standardPitchStickViewColor = param.scoring.standardPitchStickViewColor
        karaokeView.scoringView.standardPitchStickViewHeight = param.scoring.standardPitchStickViewHeight
        karaokeView.scoringView.defaultPitchCursorX = param.scoring.defaultPitchCursorX
        karaokeView.scoringView.topSpaces = param.scoring.topSpaces
        karaokeView.scoringView.viewHeight = param.scoring.viewHeight
        karaokeView.scoringView.movingSpeedFactor = param.scoring.movingSpeedFactor
        karaokeView.scoringView.showDebugView = param.scoring.showDebugView
        karaokeView.scoringView.hitScoreThreshold = param.scoring.hitScoreThreshold
    }
    
    @objc func buttonTap(_ sender: UIButton) {
        switch sender {
        case skipButton:
            delegate?.mainView(self, onAction: .skip)
            return
        case setButton:
            delegate?.mainView(self, onAction: .set)
            return
        case changeButton:
            delegate?.mainView(self, onAction: .change)
            return
        case quickButton:
            delegate?.mainView(self, onAction: .quick)
            return
        case pauseButton:
            delegate?.mainView(self, onAction: .pause)
            return
        case changePlayModeButton:
            delegate?.mainView(self, onAction: .changePlayMode)
            return
        default:
            break
        }
    }
    
    func setConsoleText(_ text: String) {
        consoleView.set(text: text)
        consoleView.isHidden = text.isEmpty
    }
}

class ConsoleView: UIView {
    private let label = UILabel()
    
    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = UIColor.black.withAlphaComponent(0.2)
        
        label.numberOfLines = 0
        label.textColor = .white
        label.font = .systemFont(ofSize: 9)
        addSubview(label)
        label.translatesAutoresizingMaskIntoConstraints = false
        label.leftAnchor.constraint(equalTo: leftAnchor).isActive = true
        label.rightAnchor.constraint(equalTo: rightAnchor).isActive = true
        label.topAnchor.constraint(equalTo: topAnchor).isActive = true
        label.bottomAnchor.constraint(equalTo: bottomAnchor).isActive = true
    }
    
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }
    
    func set(text: String) {
        label.text = text
    }
}
