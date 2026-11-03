//
//  Events.swift
//  NewApi
//
//  Created by ZYP on 2022/11/22.
//

import Foundation

@objc public protocol KaraokeDelegate: NSObjectProtocol {
    /// 请求跳转前回调。返回 false 可取消跳转并保留当前歌词进度和分数。
    /// - Note: 未实现时默认允许跳转；返回 true 后才会重置跳转位置之后的分数并调用 didDragTo。
    /// - Parameter position: 请求的歌曲进度 (ms)
    @objc optional func onKaraokeView(view: KaraokeView, shouldSeekTo position: UInt) -> Bool

    /// 歌词拖拽或 seek(to:) 被接受后回调，此时已更新跳转位置对应的分数。
    /// - Note: 用户拖拽需启用 draggable；未实现 shouldSeekTo 时保持默认允许跳转的行为。
    /// - Parameters:
    ///   - view: KaraokeView
    ///   - position: 当前时间点 (ms)
    @objc optional func onKaraokeView(view: KaraokeView, didDragTo position: UInt)
    
    /// 歌曲播放完一行(Line)时的歌词回调
    /// - Parameters:
    ///   - model: 行信息
    ///   - score: 当前行得分 [0, 100]
    ///   - cumulativeScore: 累计分数
    ///   - lineIndex: 行索引号 最小值：0
    ///   - lineCount: 总行数
    @objc optional func onKaraokeView(view: KaraokeView,
                                      didFinishLineWith model: LyricLineModel,
                                      score: Int,
                                      cumulativeScore: Int,
                                      lineIndex: Int,
                                      lineCount: Int)
}

/// 分数计算协议
@objc public protocol IScoreAlgorithm {
    // MARK: - 自定义分数
    
    /// 计算当前行(Line)的分数
    /// - Parameters:
    ///   - models: 字得分信息集合
    /// - Returns: 计算后的分数 [0, 100]
    @objc func getLineScore(with toneScores: [ToneScoreModel]) -> Int
}

/// 日志协议
@objc public protocol ILogger {
    /// 日志输出
    /// - Note: 在子线程执行
    /// - Parameters:
    ///   - content: 内容
    ///   - tag: 标签
    ///   - time: 时间
    ///   - level: 等级
    @objc func onLog(content: String, tag: String?, time: String, level: LoggerLevel)
}

@objc public enum LoggerLevel: UInt8, CustomStringConvertible {
    case debug, info, warning, error
    
    public var description: String {
        switch self {
        case .debug:
            return "D"
        case .info:
            return "I"
        case .warning:
            return "W"
        case .error:
            return "E"
        }
    }
}
