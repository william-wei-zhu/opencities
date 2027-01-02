import Foundation
import simd

public struct Triangle: Sendable, Equatable {
    public var a, b, c: SIMD3<Float>
    public init(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>) { (self.a, self.b, self.c) = (a, b, c) }

    /// Möller–Trumbore, both sides. Returns the distance along a normalized direction.
    public func intersect(origin: SIMD3<Float>, direction: SIMD3<Float>) -> Float? {
        let e1 = b - a, e2 = c - a
        let p = simd_cross(direction, e2)
        let det = simd_dot(e1, p)
        guard abs(det) > 1e-7 else { return nil }
        let s = origin - a
        let u = simd_dot(s, p) / det
        let q = simd_cross(s, e1)
        let v = simd_dot(direction, q) / det
        guard u >= -1e-5, v >= -1e-5, u + v <= 1 + 1e-5 else { return nil }
        let t = simd_dot(e2, q) / det
        return t >= 0 ? t : nil
    }

    /// Distance from a point to the closest point of the triangle (Ericson, Real-Time Collision Detection 5.1.5).
    public func distance(to p: SIMD3<Float>) -> Float {
        let ab = b - a, ac = c - a, ap = p - a
        let d1 = simd_dot(ab, ap), d2 = simd_dot(ac, ap)
        if d1 <= 0, d2 <= 0 { return simd_distance(p, a) }
        let bp = p - b
        let d3 = simd_dot(ab, bp), d4 = simd_dot(ac, bp)
        if d3 >= 0, d4 <= d3 { return simd_distance(p, b) }
        let vc = d1 * d4 - d3 * d2
        if vc <= 0, d1 >= 0, d3 <= 0 { return simd_distance(p, a + ab * (d1 / (d1 - d3))) }
        let cp = p - c
        let d5 = simd_dot(ab, cp), d6 = simd_dot(ac, cp)
        if d6 >= 0, d5 <= d6 { return simd_distance(p, c) }
        let vb = d5 * d2 - d1 * d6
        if vb <= 0, d2 >= 0, d6 <= 0 { return simd_distance(p, a + ac * (d2 / (d2 - d6))) }
        let va = d3 * d6 - d5 * d4
        if va <= 0, d4 - d3 >= 0, d5 - d6 >= 0 {
            return simd_distance(p, b + (c - b) * ((d4 - d3) / ((d4 - d3) + (d5 - d6))))
        }
        let denominator = 1 / (va + vb + vc)
        return simd_distance(p, a + ab * (vb * denominator) + ac * (vc * denominator))
    }
}

public struct PickHit: Sendable, Equatable {
    public let building: Int
    public let id: String
    public let distance: Float
}

/// Finds buildings on the CPU, in city coordinates, without an entity or collider for each one.
/// A building is rejected by its bounding box first, then tested triangle by triangle.
public struct BuildingIndex: Sendable {
    private struct Entry: Sendable {
        var low = SIMD3<Float>(repeating: .infinity)
        var high = SIMD3<Float>(repeating: -.infinity)
        var triangles: [Triangle] = []
    }

    public private(set) var ids: [String] = []
    private var entries: [Entry] = []
    private var cells: [SIMD2<Int>: [Int]] = [:]

    private static func cell(_ p: SIMD2<Float>) -> SIMD2<Int> {
        SIMD2(Int(floor(p.x / 32)), Int(floor(p.y / 32)))
    }

    public init(tiles: [Tile]) {
        for tile in tiles { add(tile) }
        for (i, entry) in entries.enumerated() where !entry.triangles.isEmpty {
            let a = Self.cell([entry.low.x, entry.low.z]), b = Self.cell([entry.high.x, entry.high.z])
            for x in a.x ... b.x {
                for z in a.y ... b.y { cells[[x, z], default: []].append(i) }
            }
        }
    }

    private mutating func add(_ tile: Tile) {
        let base = ids.count
        ids += tile.buildingIDs
        entries += Array(repeating: Entry(), count: tile.buildingIDs.count)
        for kind in MaterialKind.allCases {
            guard let mesh = tile.meshes[kind], let buildings = mesh.buildings else { continue }
            for i in stride(from: 0, to: mesh.indices.count, by: 3) {
                let building = buildings[Int(mesh.indices[i])]
                let triangle = Triangle(mesh.positions[Int(mesh.indices[i])], mesh.positions[Int(mesh.indices[i + 1])],
                                        mesh.positions[Int(mesh.indices[i + 2])])
                let b = base + Int(building)
                entries[b].triangles.append(triangle)
                entries[b].low = simd_min(entries[b].low, simd_min(triangle.a, simd_min(triangle.b, triangle.c)))
                entries[b].high = simd_max(entries[b].high, simd_max(triangle.a, simd_max(triangle.b, triangle.c)))
            }

        }
    }

    public func roof(at point: SIMD2<Float>) -> Float? {
        var height: Float?
        for i in cells[Self.cell(point)] ?? [] {
            let entry = entries[i]
            guard point.x >= entry.low.x, point.x <= entry.high.x, point.y >= entry.low.z, point.y <= entry.high.z else { continue }
            for triangle in entry.triangles {
                if let t = triangle.intersect(origin: [point.x, 10_000, point.y], direction: [0, -1, 0]) {
                    height = max(height ?? -.infinity, 10_000 - t)
                }
            }
        }
        return height
    }

    /// A vertical wall can be thinner than a movement substep or have no
    /// roof. Test only buildings in the grid cells crossed by that substep.
    func crossesWall(from: SIMD3<Float>, to: SIMD3<Float>) -> Bool {
        let delta = to - from
        guard delta.x != 0 || delta.z != 0 else { return false }
        let origin = from + SIMD3<Float>(0, 0.05, 0)
        let end = origin + delta
        let low = simd_min(origin, end), high = simd_max(origin, end)
        let a = Self.cell([low.x, low.z]), b = Self.cell([high.x, high.z])
        let length = simd_length(delta)
        let direction = delta / length
        for x in a.x...b.x {
            for z in a.y...b.y {
                for i in cells[[x, z]] ?? [] {
                    let entry = entries[i]
                    guard simd_reduce_max(entry.low - high) <= 0,
                          simd_reduce_max(low - entry.high) <= 0 else { continue }
                    for face in entry.triangles {
                        if let distance = face.intersect(origin: origin, direction: direction),
                           distance > 0 && distance <= length { return true }
                    }
                }
            }
        }
        return false
    }

    public func triangles(of building: Int) -> [Triangle] {
        entries.indices.contains(building) ? entries[building].triangles : []
    }

    func visibleBuildings(in cut: TableCut) -> [Bool] {
        entries.map { !$0.triangles.isEmpty && cut.contains(low: $0.low, high: $0.high) }
    }

    /// Every triangle of the building with this id, also when tiles split it.
    public func triangles(id: String) -> [Triangle] {
        ids.indices.filter { ids[$0] == id }.flatMap { entries[$0].triangles }
    }

    public func roof(of id: String) -> SIMD3<Float>? {
        var low = SIMD3<Float>(repeating: .infinity), high = -low
        for i in ids.indices where ids[i] == id {
            low = simd_min(low, entries[i].low)
            high = simd_max(high, entries[i].high)
        }
        guard high.y.isFinite else { return nil }
        return [(low.x + high.x) / 2, high.y, (low.z + high.z) / 2]
    }

    /// The first building that a ray hits.
    public func pick(origin: SIMD3<Float>, direction: SIMD3<Float>) -> PickHit? {
        let direction = simd_normalize(direction)
        let inverse = 1 / direction
        var best: PickHit?
        for (index, entry) in entries.enumerated() where !entry.triangles.isEmpty {
            let t1 = (entry.low - origin) * inverse, t2 = (entry.high - origin) * inverse
            let enter = simd_reduce_max(simd_min(t1, t2)), leave = simd_reduce_min(simd_max(t1, t2))
            guard leave >= max(enter, 0), enter < best?.distance ?? .infinity else { continue }
            for triangle in entry.triangles {
                if let t = triangle.intersect(origin: origin, direction: direction), t < best?.distance ?? .infinity {
                    best = PickHit(building: index, id: ids[index], distance: t)
                }
            }
        }
        return best?.id.hasPrefix("local:") == true ? nil : best
    }

    /// The building whose surface is closest to a point, such as the point of a tap on the city.
    public func pick(point: SIMD3<Float>, tolerance: Float) -> PickHit? {
        let best = nearest(point: point, tolerance: tolerance)
        return best?.id.hasPrefix("local:") == true ? nil : best
    }

    func nearest(point: SIMD3<Float>, tolerance: Float) -> PickHit? {
        var best: PickHit?
        for (index, entry) in entries.enumerated() where !entry.triangles.isEmpty {
            guard simd_distance(point, simd_clamp(point, entry.low, entry.high)) <= tolerance else { continue }
            for triangle in entry.triangles {
                let distance = triangle.distance(to: point)
                if distance <= tolerance, distance < best?.distance ?? .infinity {
                    best = PickHit(building: index, id: ids[index], distance: distance)
                }
            }
        }
        return best
    }
}
