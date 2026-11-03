import Foundation
import AgoraRtcKit
enum Config {
    static let rtcAppId = "rtc"
    static let rtcCertificate = "rtc-cert"
    static let mccAppId = "mcc"
    static let mccCertificate = "mcc-cert"
    static let hostUid: UInt = 7
    static let mccUid: UInt = 7
    static let channelId = "test"
    static let mccDomain: String? = nil
}
enum Log {
    static func info(text: String, tag: String = "") {}
    static func debug(text: String, tag: String = "") {}
    static func errorText(text: String, tag: String = "") {}
}
typealias AgoraMusicContentCenterPreloadStatus = AgoraMusicContentCenterPreloadState
typealias AgoraMusicContentCenterStatusCode = AgoraMusicContentCenterStateReason
extension AgoraMusicContentCenter { enum LyricFileType: Int { case xml, lrc } }
extension Double { var keep3: Double { self } }
