import CryptoKit
import Foundation

/// One directory, including previous servers and bakes. File dates are the LRU list,
/// so evictions survive restarts and a system purge needs no index repair.
public actor TileCache {
    public static let shared = TileCache(directory: URL.cachesDirectory.appending(path: "SpatialTiles"))
    private let directory: URL
    private let limit: Int
    private let files = FileManager.default

    public init(directory: URL, limit: Int = 192 * 1024 * 1024) {
        self.directory = directory
        self.limit = limit
    }

    private func path(_ key: String) -> URL {
        directory.appending(path: SHA256.hash(data: Data(key.utf8)).map { String(format: "%02x", $0) }.joined())
    }

    func read(_ key: String) -> Data? {
        let url = path(key)
        guard let data = try? Data(contentsOf: url) else { return nil }
        try? files.setAttributes([.modificationDate: Date()], ofItemAtPath: url.path)
        return data
    }

    func store(_ data: Data, for key: String) throws {
        guard data.count <= limit else { return }
        try files.createDirectory(at: directory, withIntermediateDirectories: true)
        let target = path(key)
        let keys: Set<URLResourceKey> = [.fileSizeKey, .contentModificationDateKey]
        let entries = try files.contentsOfDirectory(at: directory, includingPropertiesForKeys: Array(keys))
            .filter { $0.lastPathComponent != target.lastPathComponent }
            .map { ($0, try $0.resourceValues(forKeys: keys)) }
        var total = entries.reduce(data.count) { $0 + ($1.1.fileSize ?? 0) }
        if total > limit {
            for (url, info) in entries.sorted(by: {
                ($0.1.contentModificationDate ?? .distantPast) < ($1.1.contentModificationDate ?? .distantPast)
            }) {
                try files.removeItem(at: url)
                total -= info.fileSize ?? 0
                if total <= limit { break }
            }
        }
        try data.write(to: target, options: .atomic)
    }
}
