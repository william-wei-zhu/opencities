import Foundation
import simd

/// Resolve the moving pointer once. Every subsequent URL, including sidecars,
/// stays in this immutable directory even if a new bake is published.
public struct Bake: Sendable {
    public let manifest: Manifest
    public let base: URL
    public let names: [String: String]
    public let notice: String?

    public static func open(_ server: URL) async throws -> Bake {
        let current = try Current.read(await fetch("current.json", from: server))
        let manifest = try current.pinned(await fetch(current.manifest, from: server))
        let base = server.appending(path: current.bakeId, directoryHint: .isDirectory)
        let data = try await fetch(manifest.buildings.file, from: base)
        try manifest.buildings.verify(data)
        let names = try JSONDecoder().decode([String: String].self, from: data)
        var notice: String?
        if let record = manifest.notice {
            let text = try await fetch(record.file, from: base)
            try record.verify(text)
            notice = String(decoding: text, as: UTF8.self)
        }
        return Bake(manifest: manifest, base: base, names: names, notice: notice)
    }

    public func photo(_ photo: Manifest.Photo) async throws -> Data {
        let data = try await Self.fetch(photo.file, from: base)
        try photo.verify(data)
        return data
    }

    /// Load only when a headless host needs it. Keys match its synchronous asset(path) lookup.
    public func engineAssets(retaining names: Set<String>? = nil) async throws -> [String: String] {
        var assets: [String: String] = [:]
        let paths = names.map { Set($0.map { "\(manifest.place)/\($0).json" }) }
        for name in ["place", "scene", "edits"] {
            let path = "\(manifest.place)/\(name).json"
            guard manifest.engine.contains(where: { $0.path == path }) else { throw GLBError("Missing \(path)") }
        }
        for record in manifest.engine {
            try Task.checkCancellation()
            do {
                let data = try await Self.fetch(record.file, from: base)
                try record.verify(data)
                if let paths, !paths.contains(record.path) { continue }
                guard let text = String(data: data, encoding: .utf8) else { throw GLBError("Invalid UTF-8") }
                assets[record.path] = text
            } catch {
                try Task.checkCancellation()
                throw GLBError("\(record.path): \(error.localizedDescription)")
            }
        }
        return assets
    }

    // TileCache already owns persistent residency. A reload policy bypasses
    // cache reads but doesn't prevent URLSession caching a second copy.
    private static let session: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.urlCache = nil
        return URLSession(configuration: configuration)
    }()

    static func fetch(_ file: String, from base: URL) async throws -> Data {
        let url = base.appending(path: file)
        if url.isFileURL { return try Data(contentsOf: url) }
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        let (data, response) = try await session.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw GLBError("Could not load \(file)") }
        return data
    }
}

public struct TileKey: Hashable, Sendable {
    public let entry: Manifest.Entry
    public var file: String { entry.file }
}

public struct TilePlan: Equatable, Sendable {
    static let trafficBudget = 16_000
    static let treeBudget = 28_000
    static let streetReach: Float = 400
    private static let streetPreference: Float = 80
    public let keys: [TileKey]
    public var entries: [Manifest.Entry] { keys.map(\.entry) }
    public let budget: Int
    public let moverReserve: Int
    public var staticBudget: Int { budget - moverReserve }
    public let entityBudget: Int
    public let byteBudget: Int
    public let geometryBytes: Int
    let viewer: SIMD3<Float>?
    let focus: SIMD2<Float>

    public static func overview(_ manifest: Manifest) -> Self {
        Self(manifest.roots, immersive: false)
    }

    public static func tabletop(_ manifest: Manifest, focus: SIMD2<Float>, radius: Float,
                                previous: TilePlan? = nil) -> Self {
        let width = simd_reduce_max(manifest.extent.max - manifest.extent.min)
        guard radius < width / 2 else { return .overview(manifest) }
        let visible = manifest.visibleDistricts(center: focus, radius: radius + 30)
        let plan = Self(visible, immersive: false, focus: focus)
        guard !plan.keys.isEmpty else { return .overview(manifest) }
        guard radius <= streetReach + streetPreference else { return plan }
        return plan.upgrading(manifest, reach: min(radius, 150), retained: previous?.streetParents ?? [],
                              retainOnly: radius > streetReach).plan
    }

    private var streetParents: Set<Manifest.Cell> {
        Set(entries.compactMap { $0.tier == "street" ? $0.cell?.parent : nil })
    }

    private func fits(_ manifest: Manifest) -> Bool {
        let reserve = manifest.prototypes.isEmpty ? 0 : Self.treeBudget
        return !keys.isEmpty && meshTriangles + reserve <= staticBudget
    }

    // Choose by the closest actual child bounds. A district can omit both
    // tall and small geometry, so its own box isn't a proxy for street detail.
    private func upgrading(_ manifest: Manifest, reach: Float, retained: Set<Manifest.Cell>,
                           ground: Float = 0, retainOnly: Bool = false) -> (plan: Self, blocked: Bool) {
        var families: [(parent: Manifest.Entry, children: [Manifest.Entry], score: Float, keep: Bool)] = []
        for parent in entries where parent.tier == "district" {
            guard let cell = parent.cell, let children = manifest.children[cell] else { continue }
            let keep = retained.contains(cell)
            if retainOnly && !keep { continue }
            let distance = children.reduce(Float.infinity) { best, child in
                min(best, child.distance(to: focus, eye: viewer, ground: ground))
            }
            let score = distance - (keep ? Self.streetPreference : 0)
            if score <= reach { families.append((parent, children, score, keep)) }
        }
        families.sort { $0.score == $1.score ? $0.parent.file < $1.parent.file : $0.score < $1.score }
        var chosen = self
        for (index, family) in families.enumerated() {
            let replacement = Self(chosen.entries.filter { $0 != family.parent } + family.children,
                                   immersive: viewer != nil, focus: focus, viewer: viewer)
            guard replacement.fits(manifest) else {
                // Don't spend the remaining budget on a cheaper, more distant street.
                let blocked = index == 0 && (family.keep || family.parent.intersects(center: focus, radius: 0))
                return (chosen, blocked)
            }
            chosen = replacement
        }
        return (chosen, false)
    }

    public static func immersive(_ manifest: Manifest, focus: SIMD2<Float>? = nil, altitude: Float = 0,
                                 elevation: Float? = nil, previous: TilePlan? = nil) -> Self {
        let point = focus ?? manifest.spawn.focus
        let eye = SIMD3(point.x, (elevation ?? manifest.spawn.y + altitude) + 1.6, point.y)
        let retained = previous?.streetParents ?? []
        let ground = (elevation ?? manifest.spawn.y + altitude) - altitude
        func plan(_ entries: [Manifest.Entry]) -> Self {
            Self(entries, immersive: true, focus: point, viewer: eye)
        }

        // Each radius covers a complete square, never just the cheapest tiles.
        // Narrow to 450 m for street detail, with an 80 m exit band. Only
        // shrink further if even district detail won't fit.
        var fallback: Self?
        for radius: Float in [1_200, 800, 450, 370, 250, 125, 75] {
            if radius == 370 && retained.isEmpty { continue }
            if radius < 370, let fallback, fallback.fits(manifest) { return fallback }
            var base = manifest.immersiveBase(center: point, radius: radius)
            guard base.contains(where: { $0.tier != "overview" && $0.intersects(center: point, radius: 0) })
            else { continue }
            var chosen = plan(base)
            if !chosen.fits(manifest) && base.contains(where: { $0.tier == "overview" }) {
                base.removeAll { $0.tier == "overview" }
                chosen = plan(base)
            }
            guard !chosen.keys.isEmpty else { continue }
            guard chosen.fits(manifest) else {
                if fallback == nil { fallback = chosen }
                continue
            }
            if fallback?.fits(manifest) != true { fallback = chosen }
            let upgrade = chosen.upgrading(manifest, reach: streetReach, retained: retained, ground: ground)
            if !upgrade.blocked { return upgrade.plan }
        }
        return fallback ?? plan([])
    }

    public let meshTriangles: Int

    private init(_ entries: [Manifest.Entry], immersive: Bool, focus: SIMD2<Float> = .zero,
                 viewer: SIMD3<Float>? = nil) {
        self.focus = focus
        self.viewer = viewer
        budget = immersive ? 500_000 : 250_000
        moverReserve = immersive ? Self.trafficBudget : 0
        entityBudget = immersive ? 720 : 360
        byteBudget = (immersive ? 192 : 96) * 1_048_576
        meshTriangles = entries.reduce(0) { $0 + $1.triangles }
        let bytes = entries.reduce(0) { $0 + $1.geometryBytes }
        guard meshTriangles <= budget - moverReserve, bytes <= byteBudget,
              entries.count * MaterialKind.allCases.count <= entityBudget else {
            keys = []
            geometryBytes = 0
            return
        }
        keys = entries.map { TileKey(entry: $0) }
        geometryBytes = bytes
    }
}

private extension Manifest {
    func immersiveBase(center: SIMD2<Float>, radius: Float) -> [Entry] {
        let active = visibleDistricts(center: center, radius: radius).filter { $0.tier != "overview" }
        let expanded = Set(active.compactMap { entry -> Cell? in
            guard let cell = entry.cell else { return nil }
            return cell.zoom == 17 ? cell.parent?.parent : cell.parent
        })
        // A distant overview is backdrop only. Never draw it over its own
        // descendants, including street cells with no intermediate district.
        let backdrop = roots.filter {
            $0.tier == "overview" && $0.intersects(center: center, radius: 1_650)
                && $0.cell.map { !expanded.contains($0) } == true
        }
        return active + backdrop
    }

    func visibleDistricts(center: SIMD2<Float>, radius: Float) -> [Entry] {
        // Replace each overview in full, then cull the result against the volume.
        // In SF one parent has 440k triangles of children, but only 56k at 32×.
        let districts = roots.flatMap { root -> [Entry] in
            guard root.tier == "overview", let cell = root.cell else { return [root] }
            return children[cell] ?? [root]
        }
        return districts.filter { entry in
            if entry.intersects(center: center, radius: radius) { return true }
            guard let cell = entry.cell, let descendants = children[cell] else { return false }
            return descendants.contains { $0.intersects(center: center, radius: radius) }
        }
    }
}

private extension Manifest.Entry {
    func distance(to point: SIMD2<Float>, eye: SIMD3<Float>?, ground: Float) -> Float {
        let nearest = simd_clamp(point, SIMD2(bounds[0], bounds[1]), SIMD2(bounds[2], bounds[3]))
        let delta = nearest - point
        guard let eye else { return simd_length(delta) }
        // Older v2 bakes have only XZ bounds. Estimate their plane from the baked footing.
        let y = heights.map { min($0[1], max($0[0], eye.y)) } ?? ground
        return simd_length(SIMD3(delta.x, eye.y - y, delta.y))
    }

    var geometryBytes: Int { bytes + vertices * 56 + triangles * 60 + treeCount * MemoryLayout<Tree>.stride }
}

public actor TileStore {
    nonisolated let manifest: Manifest
    private nonisolated let base: URL

    public init(bake: Bake) {
        manifest = bake.manifest
        base = bake.base
    }

    public nonisolated func prepare(_ key: TileKey) async throws -> (Tile, TileSurface) {
        try Task.checkCancellation()
        let tile = try await read(key.entry) { try manifest.decode($0, for: key.entry) }
        try Task.checkCancellation()
        return (tile, TileSurface(tile: tile))
    }

    nonisolated func read<T: Sendable>(_ entry: any FileRecord, decode: @Sendable (Data) throws -> T) async throws -> T {
        if let data = await TileCache.shared.read(entry.sha256), let hit = try? decode(data) {
            return hit
        }
        for delay in [0, 250, 1_000] {
            try await Task.sleep(for: .milliseconds(delay))
            do {
                let data = try await Bake.fetch(entry.file, from: base)
                try Task.checkCancellation()
                let tile = try decode(data)
                try? await TileCache.shared.store(data, for: entry.sha256)
                return tile
            } catch {
                try Task.checkCancellation()
                if delay == 1_000 { throw error }
            }
        }
        throw GLBError("Could not load \(entry.file)")
    }
}

extension Tile {
    public var triangles: Int { meshes.values.reduce(0) { $0 + $1.indices.count / 3 } }
}
