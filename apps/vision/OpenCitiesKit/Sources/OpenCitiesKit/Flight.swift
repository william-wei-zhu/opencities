import Foundation
import simd

/// Metres per second. Keep in sync with PACE in packages/opencities/src/engine/explore/headset.ts.
public enum Pace {
    public static let walk: Float = 3, run: Float = 8, fly: Float = 14, rush: Float = 45
    public static let lift: Float = 8, climb: Float = 25
}

/// Baked footing is authoritative even when a shared-engine sweep is available.
public protocol FlightSurface {
    func ground(at point: SIMD2<Float>) -> Float?
    func roof(at point: SIMD2<Float>) -> Float?
    func blocks(from: SIMD3<Float>, to: SIMD3<Float>) -> Bool
}

public extension FlightSurface {
    func blocks(from: SIMD3<Float>, to: SIMD3<Float>) -> Bool { false }
}

public struct Flight: Sendable {
    public private(set) var position: SIMD3<Float>
    public private(set) var velocity = SIMD3<Float>.zero
    public private(set) var altitude: Float = 0
    public private(set) var yaw: Float = 0
    public private(set) var destination: SIMD2<Float>?
    public private(set) var landing = false

    public init(at start: SIMD3<Float>, facing: Float = 0) {
        position = start
        yaw = facing * .pi / 180
    }

    /// Keep an open authored view. In a corner, prefer seeing a street
    /// across the field of view to a long sightline along a blank wall.
    public static func street(at start: SIMD3<Float>, facing: Float, over surface: any FlightSurface) -> Flight {
        let clearance = (0..<24).map { step -> Int in
            let ray = Flight(at: start, facing: facing + Float(step * 15))
            let direction = ray.orientation.inverse.act(SIMD3<Float>(0, 0, -1))
            for distance in 1...32 {
                let point = start + direction * Float(distance)
                if surface.roof(at: [point.x, point.z]) != nil { return distance - 1 }
            }
            return 32
        }
        var best = 0, score = -1
        for turn in [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6] {
            let center = 24 + turn * 2
            let front = clearance[center % 24]
            let fan = (-3...3).map { clearance[(center + $0) % 24] }
            let width = min(8, fan.min() ?? 0)
            if turn == 0 && width >= 6 && front >= 12 { break }
            let value = width * 12 + front * 2 + fan.reduce(0) { $0 + min(12, $1) }
            if value > score { best = turn; score = value }
        }
        return Flight(at: start, facing: facing + Float(best * 30))
    }

    /// The city follows the hand, so the viewer moves the opposite way.
    public static func pull(from start: SIMD3<Float>, to end: SIMD3<Float>) -> SIMD3<Float> {
        start - end
    }

    public static func target(offset: SIMD3<Float>, boost: Bool) -> SIMD3<Float> {
        let length = simd_length(offset)
        guard length.isFinite, length > 0.015 else { return .zero }
        let stick = offset / length * pow(min(1, (length - 0.015) / 0.14), 2)
        let speed = boost ? Pace.rush : Pace.fly
        return stick * SIMD3(speed, boost ? Pace.climb : Pace.lift, speed)
    }

    public mutating func stop() {
        velocity = .zero
        destination = nil
        landing = false
    }

    public mutating func turn(right: Bool) {
        stop()
        yaw = (yaw + (right ? .pi / 6 : -.pi / 6)).remainder(dividingBy: 2 * .pi)
    }

    public mutating func land() {
        destination = nil
        landing = true
    }

    public mutating func travel(to point: SIMD2<Float>, over surface: any FlightSurface, instantly: Bool) {
        stop()
        guard let ground = surface.ground(at: point), surface.roof(at: point) == nil else { return }
        if instantly {
            position = [point.x, ground, point.y]
            altitude = 0
        } else {
            destination = point
        }
    }

    public var orientation: simd_quatf { simd_quatf(angle: yaw, axis: [0, 1, 0]) }

    public mutating func step(seconds: Float, offset: SIMD3<Float>, boost: Bool, over surface: any FlightSurface) {
        guard seconds.isFinite, seconds > 0, seconds < 0.25 else { stop(); return }
        let dt = min(seconds, 0.05)
        var target = orientation.inverse.act(Self.target(offset: offset, boost: boost))
        if target != .zero {
            destination = nil
            landing = false
        } else if let destination {
            let delta = destination - SIMD2(position.x, position.z)
            let distance = simd_length(delta)
            if distance < 0.25 { land() }
            else { target = SIMD3(delta.x, 0, delta.y) * min(1.5, Pace.fly / distance) }
        }
        if landing || target.y < 0 {
            let p = SIMD2(position.x, position.z)
            let bottom = max(surface.ground(at: p) ?? position.y, surface.roof(at: p) ?? -.infinity)
            let descent = max(0.4, (position.y - bottom) * 1.2)
            if landing {
                target.y = -min(Pace.lift, descent)
                if position.y <= bottom { stop(); return }
            } else { target.y = max(target.y, -descent) }
        }
        if altitude < 0.1 && target.y <= 0 {
            let factor = (boost ? Pace.run : Pace.walk) / (boost ? Pace.rush : Pace.fly)
            target.x *= factor
            target.z *= factor
        }
        let ease: Float = target == .zero || landing ? 0.24 : 0.40
        velocity += (target - velocity) * (1 - exp(-dt / ease))
        if simd_length_squared(velocity) < 0.0001 { stop(); return }
        move(velocity * dt, over: surface)
    }

    /// Reduced Motion moves only once, on release. It sweeps the same path as continuous flight.
    public mutating func hop(offset: SIMD3<Float>, over surface: any FlightSurface) {
        stop()
        move(orientation.inverse.act(Self.target(offset: offset, boost: false)), over: surface)
    }

    private mutating func move(_ delta: SIMD3<Float>, over surface: any FlightSurface) {
        let count = max(1, Int(ceil(simd_length(delta) / 0.2)))
        let part = delta / Float(count)
        for _ in 0 ..< count {
            var next = position + part
            let point = SIMD2(next.x, next.z)
            guard let terrain = surface.ground(at: point) else { stop(); return }
            let roof = surface.roof(at: point) ?? -.infinity
            // A roof can support a landing, but can't pull someone through a wall.
            if roof > position.y + 0.05 || terrain > position.y + 0.35 || surface.blocks(from: position, to: next) {
                destination = nil
                velocity.x = 0
                velocity.z = 0
                if part.y > 0 {
                    position.y += part.y
                    altitude += part.y
                }
                continue
            }
            let bottom = max(terrain, roof)
            let ceiling = max(bottom, terrain + 1_200)
            if next.y < bottom || next.y > ceiling { velocity.y = 0 }
            next.y = min(ceiling, max(bottom, next.y))
            position = next
            altitude = next.y - terrain
        }
    }
}
