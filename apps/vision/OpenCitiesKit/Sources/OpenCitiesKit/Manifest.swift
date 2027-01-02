import CryptoKit
import Foundation
import simd

private func digest(_ data: Data) -> String {
    SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
}

private func hashString(_ text: String) -> Bool {
    text.count == 64 && text.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
}

protocol FileRecord: Sendable {
    var file: String { get }
    var bytes: Int { get }
    var sha256: String { get }
}

extension FileRecord {
    var valid: Bool {
        bytes > 0 && hashString(sha256) && !file.isEmpty && !file.hasPrefix("/")
            && !file.contains("..") && !file.contains("\\")
    }

    func verify(_ data: Data) throws {
        guard data.count == bytes, digest(data) == sha256 else { throw GLBError("Damaged file: \(file)") }
    }
}

public struct Current: Decodable, Sendable {
    public let version: Int
    public let bakeId, manifest, sha256: String

    public static func read(_ data: Data) throws -> Current {
        let value = try JSONDecoder().decode(Current.self, from: data)
        guard value.version == 2, hashString(value.bakeId), hashString(value.sha256),
              value.manifest == "\(value.bakeId)/manifest.json" else { throw GLBError("Invalid spatial v2 pointer") }
        return value
    }

    public func pinned(_ data: Data) throws -> Manifest {
        guard digest(data) == sha256 else { throw GLBError("Damaged manifest") }
        let value = try JSONDecoder().decode(Manifest.self, from: data)
        guard value.bakeId == bakeId else { throw GLBError("Bake ID mismatch") }
        return value
    }
}

public struct Manifest: Decodable, Sendable {
    public struct Spawn: Decodable, Sendable {
        public let x, y, z, facing: Float
        public var feet: SIMD3<Float> { [x, y, z] }
        public var focus: SIMD2<Float> { [x, z] }
    }

    public struct File: Decodable, FileRecord {
        public let file, sha256: String
        public let bytes: Int
    }

    public struct EngineFile: Decodable, FileRecord {
        public let path, file, sha256: String
        public let bytes, gzipBytes: Int
    }

    struct Prototype: Decodable, FileRecord {
        let file, sha256: String
        let bytes, vertices, triangles: Int

        func decode(_ data: Data, named name: String) throws -> MeshData {
            try verify(data)
            let tile = try Tile(data: data, prototype: name)
            guard tile.trees.isEmpty, let mesh = tile.meshes[.green],
                  mesh.positions.count == vertices, mesh.indices.count == triangles * 3
            else { throw GLBError("Manifest disagrees with \(file)") }
            return mesh
        }
    }

    struct Cell: Hashable, Sendable {
        let zoom, x, y: Int
        var parent: Cell? {
            let step = zoom == 17 ? 4 : 8
            return zoom == 12 ? nil : Cell(zoom: zoom == 17 ? 15 : 12, x: x / step, y: y / step)
        }
    }

    public struct Entry: Decodable, Hashable, FileRecord {
        public let tier, file, sha256: String
        public let bounds: [Float]
        public let heights: [Float]?
        public let triangles, vertices, bytes, treeCount: Int

        var cell: Cell? {
            guard file.hasPrefix(tier + "/"), file.hasSuffix(".glb") else { return nil }
            let fields = file.dropFirst(tier.count + 1).dropLast(4).split(separator: "_")
            guard fields.count == 3, let zoom = Int(fields[0]), let x = Int(fields[1]), let y = Int(fields[2]),
                  ["overview": 12, "district": 15, "street": 17][tier] == zoom,
                  (0 ..< (1 << zoom)).contains(x), (0 ..< (1 << zoom)).contains(y) else { return nil }
            return Cell(zoom: zoom, x: x, y: y)
        }

        public func intersects(center: SIMD2<Float>, radius: Float) -> Bool {
            bounds[0] <= center.x + radius && bounds[2] >= center.x - radius &&
            bounds[1] <= center.y + radius && bounds[3] >= center.y - radius
        }
    }

    public struct Photo: Decodable, FileRecord {
        public enum Band: String, Decodable, Sendable { case mid, far }
        public let band: Band?
        public let file: String
        public let bounds: [Float]
        public let bytes: Int
        public let sha256: String

        init(file: String, bounds: [Float], band: Band? = nil, bytes: Int = 0, sha256: String = "") {
            self.band = band
            self.file = file
            self.bounds = bounds
            self.bytes = bytes
            self.sha256 = sha256
        }

        public func uv(_ point: SIMD2<Float>) -> SIMD2<Float> {
            let low = SIMD2(bounds[0], bounds[1])
            return (point - low) / (SIMD2(bounds[2], bounds[3]) - low)
        }
    }

    public struct Source: Decodable, Sendable {
        public let name, license, url: String
        public let used: String?
    }

    public let version: Int
    public let place, credit, bakeId: String
    public let origin: [Double]
    public let elevation: Double
    public let spawn: Spawn
    public let buildings: File
    public let notice: File?
    public let engine: [EngineFile]
    public let sources: [Source]
    public let treeShapes: [String]
    let prototypes: [String: Prototype]
    public let photos: [Photo]
    public let tiles: [Entry]
    public let extent: (min: SIMD2<Float>, max: SIMD2<Float>)
    let roots: [Entry]
    let children: [Cell: [Entry]]

    private enum Keys: CodingKey {
        case version, place, credit, bakeId, origin, elevation, spawn, buildings, notice, engine, sources, treeShapes, photos, photoPages, tiles, prototypes
    }

    public init(from decoder: any Decoder) throws {
        let values = try decoder.container(keyedBy: Keys.self)
        version = try values.decode(Int.self, forKey: .version)
        guard version == 2 else { throw GLBError("Unsupported spatial version \(version)") }
        place = try values.decode(String.self, forKey: .place)
        credit = try values.decode(String.self, forKey: .credit)
        bakeId = try values.decode(String.self, forKey: .bakeId)
        origin = try values.decode([Double].self, forKey: .origin)
        elevation = try values.decode(Double.self, forKey: .elevation)
        spawn = try values.decode(Spawn.self, forKey: .spawn)
        buildings = try values.decode(File.self, forKey: .buildings)
        notice = try values.decodeIfPresent(File.self, forKey: .notice)
        engine = try values.decodeIfPresent([EngineFile].self, forKey: .engine) ?? []
        sources = try values.decode([Source].self, forKey: .sources)
        treeShapes = try values.decode([String].self, forKey: .treeShapes)
        prototypes = try values.decodeIfPresent([String: Prototype].self, forKey: .prototypes) ?? [:]
        for (name, record) in prototypes {
            guard record.valid, record.file.hasPrefix("prototypes/"), record.bytes <= 96_000_000,
                  (1...2_000_000).contains(record.vertices), (1...1_000_000).contains(record.triangles)
            else { throw GLBError("Invalid prototype \(name)") }
        }
        let original = try values.decodeIfPresent([Photo].self, forKey: .photos) ?? []
        let extra = try values.decodeIfPresent([Photo].self, forKey: .photoPages) ?? []
        guard extra.isEmpty || (original.count >= 2 && extra.allSatisfy({ $0.band != nil }))
        else { throw GLBError("Missing photo band or fallback") }
        // Preserve the final two positions: the mesh UVs refer to the far fallback.
        photos = Array(original.dropLast(2)) + extra + Array(original.suffix(2))
        tiles = try values.decode([Entry].self, forKey: .tiles)
        func bounds(_ b: [Float]) -> Bool {
            b.count == 4 && b[0] <= b[2] && b[1] <= b[3] && b.allSatisfy { abs($0) < 100_000 }
        }
        let prefix = place + "/"
        guard engine.allSatisfy({ $0.valid && $0.gzipBytes > 0 && $0.file.hasPrefix("engine/")
            && $0.path.hasPrefix(prefix) && !$0.path.contains("..") }),
              Set(engine.map(\.path)).count == engine.count,
              hashString(bakeId), origin.count == 2, !tiles.isEmpty, buildings.valid, notice?.valid != false,
              Set(photos.map(\.file)).count == photos.count,
              photos.allSatisfy({ $0.valid && bounds($0.bounds) && $0.bounds[0] < $0.bounds[2] && $0.bounds[1] < $0.bounds[3] }),
              simd_reduce_max(abs(spawn.feet)) < 100_000 else { throw GLBError("Invalid spatial manifest") }

        var low = SIMD2<Float>(repeating: .infinity), high = -low
        var cells = Set<Cell>()
        var indexed: [(Cell, Entry)] = []
        for tile in tiles {
            if let h = tile.heights {
                guard h.count == 2, h[0] <= h[1], h.allSatisfy({ abs($0) < 100_000 })
                else { throw GLBError("Invalid tile heights: \(tile.file)") }
            }
            guard tile.valid, let cell = tile.cell, cells.insert(cell).inserted, bounds(tile.bounds),
                  (1...2_000_000).contains(tile.vertices), tile.bytes <= 96_000_000,
                  (1...1_000_000).contains(tile.triangles), (0...1_000_000).contains(tile.treeCount)
            else { throw GLBError("Invalid tile \(tile.file)") }
            indexed.append((cell, tile))
            low = pointwiseMin(low, [tile.bounds[0], tile.bounds[1]])
            high = pointwiseMax(high, [tile.bounds[2], tile.bounds[3]])
        }
        extent = (low, high)
        var top: [Entry] = [], groups: [Cell: [Entry]] = [:]
        for (cell, entry) in indexed {
            if let parent = cell.parent, cells.contains(parent) {
                groups[parent, default: []].append(entry)
            } else if let ancestor = cell.parent?.parent, cells.contains(ancestor) {
                groups[ancestor, default: []].append(entry)
            } else {
                top.append(entry)
            }
        }
        roots = top
        children = groups
    }

    public static func load(from url: URL) throws -> Manifest {
        try JSONDecoder().decode(Manifest.self, from: Data(contentsOf: url))
    }

    public func decode(_ data: Data, for entry: Entry) throws -> Tile {
        try entry.verify(data)
        let tile = try Tile(data: data)
        guard tile.meshes.values.reduce(0, { $0 + $1.indices.count / 3 }) == entry.triangles,
              tile.meshes.values.reduce(0, { $0 + $1.positions.count }) == entry.vertices,
              tile.trees.count == entry.treeCount, tile.trees.allSatisfy({ treeShapes.indices.contains($0.shape) })
        else { throw GLBError("Manifest disagrees with \(entry.file)") }
        return tile
    }
}
