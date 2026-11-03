//
//  SongSourceProvider.swift
//  Demo
//
//  Created by ZYP on 2024/6/6.
//

import Foundation
import AgoraLyricsScore

struct Song {
    let name: String
    let id: Int
}

class SongSourceProvider {
    var currentIndex = 0
    
    let songs: [Song]
    let sourceType: SourceType
    
    init(sourceType: SourceType) {
        self.sourceType = sourceType
        switch sourceType {
        case .useForMcc:
            self.songs = [
                Song(name: "爱情转移", id: 7162848775797850),
                Song(name: "说爱你", id: 7104926139658410),
                Song(name: "love story", id: 7162848696618210)
            ]
        case .useForMccEx:
            self.songs = [Song(name: "offset test", id: 32056111),
                          Song(name: "绿光", id: 32133593),
                          Song(name: "在你的身边", id: 89488966),
                          Song(name: "奢香夫人", id: 32259070),
                          Song(name: "十年", id: 40289835),
                          Song(name: "明月几时有", id: 239038150)]
        }
    }
    
    func getNextSong() -> Song {
        let index = genNextIndex()
        let song = songs[index]
        return song
    }
    
    func genNextIndex() -> Int {
        let index = currentIndex
        if currentIndex == songs.count - 1 {
            currentIndex = 0
        }
        else {
            currentIndex += 1
        }
        return index
    }
}

extension SongSourceProvider {
    enum SourceType {
        case useForMcc
        case useForMccEx
    }
}
