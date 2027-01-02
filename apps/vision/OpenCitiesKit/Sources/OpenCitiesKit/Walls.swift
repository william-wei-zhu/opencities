import Foundation
import simd

/// Match floorsOf in engine/spill.ts. Negative rows are the double-bay lobby.
struct WallRows {
    let count, base, span: Float

    init(height: Float) {
        base = height > 12 ? 4.6 : 0
        span = max(2.6, height - base - (height > 7 ? 1.2 : 0.3))
        count = max(1, (span / 3.5).rounded())
    }

    func row(at meters: Float) -> Float { (meters - base) * count / span }
}

enum WallLayer: Int, CaseIterable {
    case plain, glass, ribbon, piers, punched, wide, medium, narrow, lobby
    case brick, plaster, concrete

    var size: SIMD2<Float> {
        switch self {
        case .brick: [1.2, 0.825]
        case .concrete: [3, 2.1]
        default: [2, 2]
        }
    }

    /// engine/shaders.ts: left inset, sill and head, in bays and storeys.
    var opening: (Float, Float, Float) {
        switch self {
        case .glass: (0.035, 0, 1)
        case .ribbon: (0.02, 0.36, 0.86)
        case .piers: (0.2, 0, 1)
        case .punched: (0.27, 0.28, 0.80)
        case .wide: (0.25, 0.28, 0.82)
        case .medium: (0.27, 0.28, 0.82)
        case .narrow: (0.29, 0.28, 0.82)
        case .lobby: (0.06, 0.5 / 4.6, 3.6 / 4.6)
        default: (1, 0, 0)
        }
    }

    // Premultiply each contribution by coverage before filtering. The last mip
    // then gives the mean paint, tinted glass and reflectivity independently.
    func mask(x: Float, y: Float) -> SIMD3<Float> {
        let (left, sill, head) = opening
        let side = min(x, 1 - x)
        let local = self == .wide || self == .medium || self == .narrow
        if side >= left && y >= sill && y < head {
            if self == .glass { return [0, y < 0.24 ? 0.7 : 1, 1] }
            if self == .piers && y < 0.32 { return [0.62, 0, 0.8] }
            if self == .lobby { return [0, 1, 0.5] }
            let shadow = max(1 - smooth((x - left) / 0.09), head < 1 ? 1 - smooth((head - y) / 0.13) : 0)
            return [0, 1 - 0.45 * shadow, 0.8]
        }
        var paint: Float = 1
        if self == .ribbon || self == .punched || local {
            if y < 0.06 { paint -= 0.10 }
            if local {
                let rim: Float = self == .wide ? 0.024 : self == .narrow ? 0.034 : 0.029
                if side >= left - rim && y >= sill - rim && y < head + rim { paint *= 1.12 }
                if side >= left - 0.06 && y < sill {
                    if y >= sill - 0.09 { paint *= 1.216 }
                    else if y >= sill - 0.13 { paint *= 0.86 }
                }
            } else if y >= sill - 0.09 && y < sill { paint *= 1.12 }
        }
        return [paint, 0, 0]
    }
}

private func smooth(_ t: Float) -> Float {
    let x = max(0, min(1, t))
    return x * x * (3 - 2 * x)
}

struct WallFinish {
    let facade, grain: WallLayer
    let rows: WallRows
    let tint: SIMD3<Float>
    let roughness: Float

    init(build: SIMD4<Float>, roof: Bool, color: SIMD4<Float>) {
        let height = build.w
        rows = WallRows(height: height)
        roughness = build.z == -9 ? 0.19 : 0.82
        guard !roof, height >= 2.9, (0 ... 3).contains(build.z) else {
            facade = .plain
            grain = .plain
            tint = .zero
            return
        }
        func hash(_ b: Double, _ c: Double) -> Float {
            let value = sin(Double(build.x) * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453
            return Float(value - floor(value))
        }
        let ordinary = build.y.truncatingRemainder(dividingBy: 4) < 2.5
        switch build.z {
        case 1: facade = .glass
        case 2: facade = .ribbon
        case 3: facade = .piers
        default:
            let local = smooth((40 - height) / 16)
            if ordinary && local > 0.5 {
                let pick = (hash(1.7, 4.2) - 0.5) * local
                facade = pick < -1 / 6 ? .wide : pick > 1 / 6 ? .narrow : .medium
            } else { facade = .punched }
        }
        if !ordinary || facade == .glass { grain = .plain }
        else if height < 40 && color.x > 1.65 * color.z && color.x < 0.7 { grain = .brick }
        else if height > 40 || color.x < 1.1 * color.z { grain = .concrete }
        else { grain = .plaster }
        switch hash(5.3, 9.4) {
        case ..<0.35: tint = [0.21, 0.29, 0.36]
        case ..<0.60: tint = [0.23, 0.30, 0.31]
        case ..<0.80: tint = [0.17, 0.20, 0.24]
        default: tint = [0.34, 0.44, 0.52]
        }
    }

    func coordinates(_ wall: SIMD2<Float>) -> SIMD2<Float> {
        facade == .plain ? .zero : [wall.x, rows.row(at: wall.y)]
    }

    func surface(at p: SIMD3<Float>, normal n: SIMD3<Float>) -> SIMD2<Float> {
        guard grain != .plain, n.x != 0 || n.z != 0 else { return .zero }
        let across = simd_normalize(SIMD3(n.z, 0, -n.x))
        return SIMD2(simd_dot(p, across), simd_dot(p, simd_cross(n, across))) / grain.size
    }
}

// The interleaved buffer is copied byte-for-byte, including these packed words.
func halfPair(_ x: Float, _ y: Float) -> Float {
    Float(bitPattern: UInt32(Float16(x).bitPattern) | (UInt32(Float16(y).bitPattern) << 16))
}

func colorWord(_ c: SIMD4<Float>) -> Float {
    func byte(_ v: Float) -> UInt32 { UInt32((v * 255).rounded()) }
    return Float(bitPattern: byte(c.x) | (byte(c.y) << 8) | (byte(c.z) << 16) | (byte(c.w) << 24))
}
