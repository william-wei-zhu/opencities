import Foundation
import simd

struct Spawn: Decodable, Sendable {
    let id: UInt32
    let key, color: String
    let variant: String?
}

struct Pose: Sendable {
    let id: UInt32
    let position, scale: SIMD3<Float>
    let rotation: simd_quatf

    static func decode(_ bytes: UnsafeRawBufferPointer, consume: (Pose) throws -> Void) throws {
        guard bytes.count.isMultiple(of: 52) else { throw GLBError("Truncated engine pose") }
        func word(_ i: Int) -> UInt32 {
            UInt32(littleEndian: bytes.loadUnaligned(fromByteOffset: i, as: UInt32.self))
        }
        func vector(_ i: Int) -> SIMD3<Float> {
            SIMD3(Float(bitPattern: word(i)), Float(bitPattern: word(i + 4)), Float(bitPattern: word(i + 8)))
        }
        for i in stride(from: 0, to: bytes.count, by: 52) {
            let a = vector(i + 4), b = vector(i + 16), c = vector(i + 28), p = vector(i + 40)
            let scale = SIMD3(simd_length(a), simd_length(b), simd_length(c))
            guard word(i) > 0, simd_length_squared(p).isFinite, simd_length_squared(scale).isFinite,
                  simd_reduce_min(scale) > 0 else { throw GLBError("Invalid engine pose") }
            let basis = simd_float3x3(columns: (a / scale.x, b / scale.y, c / scale.z))
            try consume(Pose(id: word(i), position: p, scale: scale, rotation: simd_quatf(basis).normalized))
        }
    }

    func interpolated(from previous: Pose?, fraction: Float) -> Pose {
        guard let previous, previous.id == id, simd_distance_squared(previous.position, position) <= 225
        else { return self }
        let t = min(1, max(0, fraction))
        return Pose(id: id, position: previous.position + (position - previous.position) * t,
                    scale: previous.scale + (scale - previous.scale) * t,
                    rotation: simd_slerp(previous.rotation, rotation, t))
    }
}

struct Mover: Sendable {
    let spawn: Spawn
    var previous: Pose?
    var pose: Pose

    static func nearest(_ movers: Dictionary<UInt32, Mover>.Values, to feet: SIMD3<Float>,
                        costs: [String: Int]) -> [Mover] {
        var ranked: [(mover: Mover, distance: Float)] = movers.map { mover in
            (mover, simd_distance_squared(mover.pose.position, feet))
        }
        ranked.sort { a, b in
            if a.distance == b.distance { return a.mover.spawn.id < b.mover.spawn.id }
            return a.distance < b.distance
        }
        var remaining = TilePlan.trafficBudget
        var result: [Mover] = []
        for (mover, _) in ranked {
            guard let cost = costs[mover.spawn.key], cost > 0, cost <= remaining else { continue }
            result.append(mover)
            remaining -= cost
            if remaining == 0 { break }
        }
        return result
    }
}

/// A short-lived horizontal stop plane from a predictive engine sweep. The
/// engine's unsmoothed ground must never become a new floor under the viewer.
struct Obstacle: Sendable {
    let origin, direction: SIMD2<Float>
    let elevation, distance: Float

    func blocks(_ from: SIMD3<Float>, _ to: SIMD3<Float>) -> Bool {
        let p = SIMD2(from.x, from.z) - origin
        let q = SIMD2(to.x, to.z) - origin
        let along = simd_dot(p, direction)
        guard abs(from.y - elevation) < 0.5, simd_length_squared(p - direction * along) < 0.16 else { return false }
        return simd_dot(q, direction) > max(along, distance)
    }
}
