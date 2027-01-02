import Foundation
import ImageIO
import Metal
import RealityKit

enum GroundGrain: Sendable {
    case asphalt, deck, terrain, paving, grass, sand

    init?(_ kind: MaterialKind) {
        switch kind {
        case .roads: self = .asphalt
        case .bridges: self = .deck
        case .ground: self = .terrain
        case .piers: self = .paving
        case .green: self = .grass
        case .sand: self = .sand
        case .water, .buildings, .landmarks: return nil
        }
    }

    func uv(_ p: SIMD3<Float>) -> SIMD2<Float> {
        let scale: Float = self == .sand ? 2.5 / 9 : 1
        return SIMD2(p.x, p.z) * scale / [12.96, 12.48]
    }

    // RGB selects asphalt, paving or grass. Only roads take the web asphalt tint.
    func weights(up: Float) -> SIMD4<Float> {
        switch self {
        case .asphalt: return [1, 0, 0, 1]
        case .grass: return [0, 0, 1, 0]
        case .paving: return [0, 1, 0, 0]
        case .sand: return [0.07 / 0.34, 0, 0, 0]
        case .deck, .terrain:
            let level = min(1, max(0, (up - 0.978) / 0.018))
            if self == .deck { return [level, 0, 0, 0] }
            // v2 has no curb boundaries. Keep joints faint on level ground
            // and use only grain on slopes, not a second strip of geometry.
            return [0.07 / 0.34, 0.5 * level, 0, 0]
        }
    }

    @MainActor private static var shared: TextureResource?

    @MainActor static func texture() async throws -> TextureResource {
        if let shared { return shared }
        guard let url = Bundle.module.url(forResource: "GroundGrain", withExtension: "png"),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
        else { throw GLBError("Missing ground grain") }
        let texture = try await TextureResource(image: image, options: .init(
            semantic: .raw, mipmapsMode: .allocateAndGenerateAll))
        if let shared { return shared }
        shared = texture
        return texture
    }

    @MainActor static func bind(_ graph: inout ShaderGraphMaterial, texture: TextureResource) throws {
        let descriptor = MTLSamplerDescriptor()
        descriptor.minFilter = .linear
        descriptor.magFilter = .linear
        descriptor.mipFilter = .linear
        descriptor.maxAnisotropy = 4
        descriptor.sAddressMode = .repeat
        descriptor.tAddressMode = .repeat
        let sampler = MaterialParameters.Texture.Sampler(descriptor)
        try graph.setParameter(name: "grain", value: .texture(.init(texture, sampler: sampler)))
    }

    static func graph(root: String, base: String) -> String {
        var source = "asset inputs:grain\n"
        func node(_ name: String, _ id: String, _ type: String, _ inputs: String...) {
            source += """
            def Shader "\(name)" {
                uniform token info:id = "\(id)"
                \(inputs.joined(separator: "\n    "))
                \(type) outputs:out
            }

            """
        }
        func wire(_ input: String, _ name: String) -> String {
            "\(input).connect = </Root/\(root)/\(name).outputs:out>"
        }
        for (i, name) in ["GrainUV", "RoadWalk", "LawnTint"].enumerated() {
            node(name, "ND_texcoord_vector2", "float2", "int inputs:index = \(i + 1)")
        }
        node("Grain", "ND_image_vector3", "float3", "asset inputs:file.connect = </Root/\(root).inputs:grain>",
             wire("float2 inputs:texcoord", "GrainUV"), "string inputs:uaddressmode = \"periodic\"",
             "string inputs:vaddressmode = \"periodic\"")
        node("Delta", "ND_subtract_vector3", "float3", wire("float3 inputs:in1", "Grain"),
             "float3 inputs:in2 = (0.5019608, 0.5019608, 0.5019608)")
        let photo = root == "Ground"
        for (i, name) in ["Road", "Walk", "Lawn", "Tint"].prefix(photo ? 3 : 4).enumerated() {
            node(name, "ND_extract_vector2", "float", wire("float2 inputs:in", i < 2 ? "RoadWalk" : "LawnTint"),
                 "int inputs:index = \(i % 2)")
        }
        node("Weights", "ND_combine3_vector3", "float3", wire("float inputs:in1", "Road"),
             wire("float inputs:in2", "Walk"), wire("float inputs:in3", "Lawn"))
        node("Selected", "ND_dotproduct_vector3", "float", wire("float3 inputs:in1", "Delta"), wire("float3 inputs:in2", "Weights"))
        if photo {
            // The web's city grass mask uses the composited photo, not a single page.
            for (i, name) in ["Red", "Green", "Blue"].enumerated() {
                node(name, "ND_extract_color3", "float", wire("color3f inputs:in", base), "int inputs:index = \(i)")
            }
            node("Other", "ND_max_float", "float", wire("float inputs:in1", "Red"), wire("float inputs:in2", "Blue"))
            node("Safe", "ND_max_float", "float", wire("float inputs:in1", "Other"), "float inputs:in2 = 0.001")
            node("Ratio", "ND_divide_float", "float", wire("float inputs:in1", "Green"), wire("float inputs:in2", "Safe"))
            node("Wild", "ND_smoothstep_float", "float", wire("float inputs:in", "Ratio"), "float inputs:low = 0.98", "float inputs:high = 1.12")
            node("Grass", "ND_extract_vector3", "float", wire("float3 inputs:in", "Delta"), "int inputs:index = 2")
            node("Cover", "ND_mix_float", "float", wire("float inputs:bg", "Selected"), wire("float inputs:fg", "Grass"), wire("float inputs:mix", "Wild"))
        }
        node("Limit", "ND_mix_float", "float", "float inputs:bg = 90", "float inputs:fg = 160",
             wire("float inputs:mix", photo ? "Wild" : "Lawn"))
        node("Distant", "ND_smoothstep_float", "float", wire("float inputs:in", "Distance"),
             "float inputs:low = 25", wire("float inputs:high", "Limit"))
        // On the tabletop world distance stays small even at city scale.
        node("Footprint", "ND_MTL_fwidth_vector2", "float2", wire("float2 inputs:p", "GrainUV"))
        node("Size", "ND_dotproduct_vector2", "float", wire("float2 inputs:in1", "Footprint"), "float2 inputs:in2 = (12.96, 12.48)")
        node("Small", "ND_smoothstep_float", "float", wire("float inputs:in", "Size"), "float inputs:low = 0.15", "float inputs:high = 0.8")
        node("Far", "ND_max_float", "float", wire("float inputs:in1", "Distant"), wire("float inputs:in2", "Small"))
        if !photo {
            // streetFragment in display RGB; RealityKit consumes linear albedo.
            func linear(_ x: Float) -> Float { pow((x + 0.055) / 1.055, 2.4) }
            node("Street", "ND_mix_float", "float", wire("float inputs:bg", "Tint"),
                 "float inputs:fg = 0", wire("float inputs:mix", "Far"))
            node("Palette", "ND_mix_color3", "color3f", wire("color3f inputs:bg", base),
                 "color3f inputs:fg = (\(linear(0.192)), \(linear(0.215)), \(linear(0.25)))", wire("float inputs:mix", "Street"))
        }
        node("Near", "ND_mix_float", "float", wire("float inputs:bg", photo ? "Cover" : "Selected"),
             "float inputs:fg = 0", wire("float inputs:mix", "Far"))
        node("Light", "ND_add_float", "float", wire("float inputs:in1", "Near"), "float inputs:in2 = 1")
        node("Detailed", "ND_multiply_color3FA", "color3f", wire("color3f inputs:in1", photo ? base : "Palette"), wire("float inputs:in2", "Light"))
        return source
    }
}
