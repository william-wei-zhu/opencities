import simd
import Foundation

/// Only the triangles needed for taps and flight survive upload. Both height
/// queries use a local grid rather than walking a city-sized index each frame.
public struct TileSurface: Sendable, FlightSurface {
    public let index: BuildingIndex
    public let triangles: Int
    private var faces: [Triangle] = []
    private var cells: [SIMD2<Int>: [Int]] = [:]
    private var terrainCount = 0

    private static func cell(_ p: SIMD2<Float>) -> SIMD2<Int> {
        [Int(floor(p.x / 64)), Int(floor(p.y / 64))]
    }

    public init(tile: Tile) {
        index = BuildingIndex(tiles: [tile])
        triangles = tile.triangles
        for kind in [MaterialKind.ground, .water, .bridges] {
            if kind == .bridges { terrainCount = faces.count }
            guard let mesh = tile.meshes[kind] else { continue }
            for i in stride(from: 0, to: mesh.indices.count, by: 3) {
                let a = mesh.positions[Int(mesh.indices[i])], b = mesh.positions[Int(mesh.indices[i + 1])]
                let c = mesh.positions[Int(mesh.indices[i + 2])]
                let low = simd_min(a, simd_min(b, c)), high = simd_max(a, simd_max(b, c))
                let first = Self.cell([low.x, low.z]), last = Self.cell([high.x, high.z])
                for x in first.x ... last.x {
                    for z in first.y ... last.y { cells[[x, z], default: []].append(faces.count) }
                }
                faces.append(Triangle(a, b, c))
            }
        }
    }

    public func roof(at point: SIMD2<Float>) -> Float? { index.roof(at: point) }

    public func ground(at point: SIMD2<Float>) -> Float? {
        height(at: point, includingBridges: true)
    }

    fileprivate func height(at point: SIMD2<Float>, includingBridges: Bool) -> Float? {
        var height: Float?
        for i in cells[Self.cell(point)] ?? [] where includingBridges || i < terrainCount {
            if let t = faces[i].intersect(origin: [point.x, 10_000, point.y], direction: [0, -1, 0]) {
                height = max(height ?? -.infinity, 10_000 - t)
            }
        }
        return height
    }
}

public struct CitySurface: Sendable, FlightSurface {
    public let parts: [TileSurface]

    public init(_ parts: [TileSurface]) { self.parts = parts }

    public func ground(at point: SIMD2<Float>) -> Float? {
        parts.lazy.compactMap { $0.ground(at: point) }.first
    }

    public func terrain(at point: SIMD2<Float>) -> Float? {
        parts.lazy.compactMap { $0.height(at: point, includingBridges: false) }.first
    }

    public func roof(at point: SIMD2<Float>) -> Float? {
        parts.lazy.compactMap { $0.roof(at: point) }.max()
    }

    public func blocks(from: SIMD3<Float>, to: SIMD3<Float>) -> Bool {
        parts.contains { $0.index.crossesWall(from: from, to: to) }
    }

    public func pick(point: SIMD3<Float>, tolerance: Float) -> String? {
        let hits = parts.compactMap { $0.index.nearest(point: point, tolerance: tolerance) }
        guard let id = hits.min(by: { $0.distance < $1.distance })?.id, !id.hasPrefix("local:") else { return nil }
        return id
    }

    public func roof(of id: String) -> SIMD3<Float>? {
        parts.compactMap { $0.index.roof(of: id) }.max { $0.y < $1.y }
    }

    public func triangles(id: String) -> [Triangle] {
        parts.flatMap { $0.index.triangles(id: id) }
    }

    public func landing(near spawn: SIMD3<Float>) -> SIMD3<Float>? {
        func open(_ p: SIMD2<Float>) -> SIMD3<Float>? {
            guard let y = ground(at: p) else { return nil }
            for x: Float in [-1, 0, 1] {
                for z: Float in [-1, 0, 1] {
                    let test = p + SIMD2(x, z)
                    guard roof(at: test) == nil, let h = ground(at: test), abs(h - y) < 0.5 else { return nil }
                }
            }
            return [p.x, y, p.y]
        }
        let center = SIMD2(spawn.x, spawn.z)
        for radius in 0 ... 25 {
            for x in -radius ... radius {
                for z in -radius ... radius where max(abs(x), abs(z)) == radius {
                    if let spot = open(center + SIMD2(Float(4 * x), Float(4 * z))) { return spot }
                }
            }
        }
        return nil
    }
}
