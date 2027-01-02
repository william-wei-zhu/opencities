import simd

/// A conservative test of the whole building in city metres, including the roof.
public struct TableCut: Equatable, Sendable {
    private let focus, half: SIMD2<Float>
    private let across, along: SIMD2<Float>
    private let floor, ceiling: Float

    public init(pose: TableTransform, size: SIMD3<Float>, scale: Float, originY: Float) {
        focus = pose.focus
        half = (SIMD2(size.x, size.z) * 0.5 - SIMD2(repeating: 0.001)) / scale
        floor = (-size.y * 0.5 - originY + 0.001) / scale
        ceiling = (size.y * 0.5 - originY - 0.001) / scale
        across = [cos(pose.yaw), sin(pose.yaw)]
        along = [-across.y, across.x]
    }

    func contains(low: SIMD3<Float>, high: SIMD3<Float>) -> Bool {
        let center = SIMD2(low.x + high.x, low.z + high.z) * 0.5 - focus
        let radius = SIMD2(high.x - low.x, high.z - low.z) * 0.5
        return low.y >= floor && high.y <= ceiling &&
            abs(simd_dot(across, center)) + simd_dot(abs(across), radius) <= half.x &&
            abs(simd_dot(along, center)) + simd_dot(abs(along), radius) <= half.y
    }
}

/// Where the city lies on the table: which point is in the middle, how close, and how far turned.
public struct TableTransform: Sendable, Equatable {
    public static let zoomRange: ClosedRange<Float> = 1 ... 64

    /// The city point (x, z) in the middle of the table.
    public var focus: SIMD2<Float> = .zero
    /// 1 shows the whole city.
    public var zoom: Float = 1
    /// Radians around the vertical axis.
    public var yaw: Float = 0

    public init() {}

    public var rotation: simd_quatf {
        simd_quatf(angle: yaw, axis: [0, 1, 0])
    }

    public func zoomed(to value: Float) -> TableTransform {
        var result = self
        result.zoom = min(max(value, Self.zoomRange.lowerBound), Self.zoomRange.upperBound)
        return result
    }

    /// Moves the city with the hand. `delta` is in table meters and `scale` is table meters per city meter.
    public func panned(by delta: SIMD3<Float>, scale: Float, limits: (min: SIMD2<Float>, max: SIMD2<Float>)) -> TableTransform {
        let city = rotation.inverse.act(delta) / scale
        var result = self
        result.focus = pointwiseMin(pointwiseMax(focus - SIMD2(city.x, city.z), limits.min), limits.max)
        return result
    }

    /// The position that puts `focus`, at height `ground`, on the table's middle point `base`.
    public func translation(scale: Float, ground: Float, base: SIMD3<Float>) -> SIMD3<Float> {
        base - rotation.act(SIMD3(focus.x, ground, focus.y) * scale)
    }

    /// In volume meters. Reserve depth for a card turning toward the viewer.
    public static func card(above roof: SIMD3<Float>, size: SIMD2<Float>, volume: SIMD3<Float>) -> SIMD3<Float> {
        let half = simd_max(size, [0.30, 0.08]) / 2
        let margin = SIMD3(half.x, half.y, simd_length(half))
        let limit = simd_max(.zero, volume / 2 - margin - SIMD3(repeating: 0.006))
        var position = roof + SIMD3<Float>(0, half.y + 0.025, 0)
        if position.y > limit.y {
            position.x += (roof.x > 0 ? -1 : 1) * (half.x + 0.055)
        }
        return simd_clamp(position, -limit, limit)
    }

    /// Close the exposed cut below the terrain at the four sides of the volume.
    /// The edge stays fixed in the room while the city turns underneath it.
    public func rim(size: SIMD2<Float>, scale: Float, datum: Float,
                    terrain: (SIMD2<Float>) -> Float?) throws -> [SIMD3<Float>] {
        let half = size / 2
        let corners: [SIMD2<Float>] = [-half, [half.x, -half.y], half, [-half.x, half.y]]
        let inverse = rotation.inverse
        var edge: [SIMD3<Float>] = []
        let steps = 96
        for i in corners.indices {
            try Task.checkCancellation()
            let a = corners[i], b = corners[(i + 1) % 4]
            for j in 0 ..< steps {
                let p = a + (b - a) * (Float(j) / Float(steps))
                let delta = inverse.act(SIMD3(p.x, 0, p.y)) / scale
                let height = terrain(focus + SIMD2(delta.x, delta.z))
                let top = height.map { max(0, datum + $0 * scale + 0.0005) } ?? 0
                edge.append([p.x, top, p.y])
            }
        }
        return edge
    }
}
