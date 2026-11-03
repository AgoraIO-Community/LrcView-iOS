import Foundation

public enum AVAudioSessionRecordPermission { case granted, denied, undetermined }

public final class AVAudioSession {
    private static let shared = AVAudioSession()
    public static func sharedInstance() -> AVAudioSession { shared }
    public var recordPermission = AVAudioSessionRecordPermission.granted
    public func requestRecordPermission(_ completion: @escaping (Bool) -> Void) {
        completion(recordPermission == .granted)
    }
}
