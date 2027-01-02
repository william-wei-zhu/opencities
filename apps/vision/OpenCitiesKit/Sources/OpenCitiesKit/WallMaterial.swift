import CoreGraphics
import Foundation
import ImageIO
import RealityKit

enum WallMaterial {
    @MainActor static func texture() async throws -> TextureResource {
        let images = try await Task.detached { try layers() }.value
        #if targetEnvironment(simulator)
        let formats = Set(images.map {
            "\($0.bitsPerPixel)bpp bitmap=\($0.bitmapInfo.rawValue) alpha=\($0.alphaInfo.rawValue) space=\(String(describing: $0.colorSpace?.name))"
        })
        CityTrace.mark("materials wall array \(images.count) slices: \(formats.sorted())")
        #endif
        return try await TextureResource.texture2DArray(
            slices: images, options: .init(semantic: .raw, mipmapsMode: .allocateAndGenerateAll))
    }

    static func layers() throws -> [CGImage] {
        let side = 256
        guard let url = Bundle.module.url(forResource: "WallGrain", withExtension: "png"),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let grain = CGImageSourceCreateImageAtIndex(source, 0, nil),
              grain.width == side, grain.height == 3 * side else {
            throw GLBError("Missing or invalid wall grain")
        }
        return try WallLayer.allCases.map { layer in
            let channel = layer.rawValue - WallLayer.brick.rawValue
            if channel >= 0 {
                guard let image = grain.cropping(to: CGRect(x: 0, y: channel * side, width: side, height: side))
                else { throw GLBError("Wall grain slice failed") }
                return image
            }
            var pixels = [UInt8](repeating: 255, count: side * side * 4)
            for y in 0 ..< side {
                for x in 0 ..< side {
                    let i = (y * side + x) * 4
                    let weights = layer.mask(x: (Float(x) + 0.5) / Float(side), y: 1 - (Float(y) + 0.5) / Float(side))
                    pixels[i] = UInt8((weights.x * 128).rounded())
                    pixels[i + 1] = UInt8((weights.y * 255).rounded())
                    pixels[i + 2] = UInt8((weights.z * 255).rounded())
                }
            }
            // RealityKit requires matching alpha metadata on every array slice,
            // even for opaque masks. WallGrain.png decodes as straight RGBA.
            guard let provider = CGDataProvider(data: Data(pixels) as CFData),
                  let image = CGImage(width: side, height: side, bitsPerComponent: 8, bitsPerPixel: 32,
                                      bytesPerRow: side * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                      bitmapInfo: .init(rawValue: CGImageAlphaInfo.last.rawValue),
                                      provider: provider, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
            else { throw GLBError("Wall texture failed") }
            return image
        }
    }

    /// Each slice has its own wrapping and mip chain. Never take fract(UV)
    /// before sampling: that would select a blurry mip at every window edge.
    static var graph: String {
        var source = "asset inputs:pattern\n"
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
            "\(input).connect = </Root/City/\(name).outputs:out>"
        }
        func component(_ name: String, _ vector: String, _ index: Int, width: Int = 2) {
            node(name, "ND_extract_vector\(width)", "float", wire("float\(width) inputs:in", vector), "int inputs:index = \(index)")
        }
        func sample(_ name: String, _ uv: String, _ layer: String, _ lod: String, gradients: String) {
            node(name + "Slice", "ND_round_float", "float", wire("float inputs:in", layer))
            node(name + "Index", "ND_convert_float_integer", "int", wire("float inputs:in", name + "Slice"))
            node(name + "Dx", "ND_MTL_dfdx_vector2", "float2", wire("float2 inputs:p", gradients))
            node(name + "Dy", "ND_MTL_dfdy_vector2", "float2", wire("float2 inputs:p", gradients))
            node(name, "ND_RealityKitTexture2DArrayGradient_vector4", "float4",
                 "asset inputs:file.connect = </Root/City.inputs:pattern>", wire("float2 inputs:texcoord", uv),
                 wire("int inputs:index", name + "Index"), "string inputs:u_wrap_mode = \"repeat\"",
                 "string inputs:v_wrap_mode = \"repeat\"", "string inputs:mip_filter = \"linear\"",
                 wire("float2 inputs:gradient_dPdx", name + "Dx"), wire("float2 inputs:gradient_dPdy", name + "Dy"),
                 "int inputs:max_anisotropy = 4", wire("float inputs:dynamic_min_lod_clamp", lod))
        }
        for (index, name) in ["Bay", "Layout", "Face", "Finish", "TintRG", "TintBA"].enumerated() {
            node(name, "ND_texcoord_vector2", "float2", "int inputs:index = \(index)")
        }
        component("U", "Bay", 0)
        component("Row", "Bay", 1)
        component("Floors", "Layout", 0)
        component("Facade", "Layout", 1)
        component("Grain", "Finish", 0)
        component("LobbyV", "Finish", 1)
        component("Red", "TintRG", 0)
        component("Green", "TintRG", 1)
        component("Blue", "TintBA", 0)
        component("Matte", "TintBA", 1)
        node("Tint", "ND_combine3_color3", "color3f", wire("float inputs:in1", "Red"),
             wire("float inputs:in2", "Green"), wire("float inputs:in3", "Blue"))

        node("LobbyU", "ND_multiply_float", "float", wire("float inputs:in1", "U"), "float inputs:in2 = 0.5")
        node("Lobby", "ND_combine2_vector2", "float2", wire("float inputs:in1", "LobbyU"), wire("float inputs:in2", "LobbyV"))
        node("WindowUV", "ND_ifgreater_vector2", "float2", "float inputs:value1 = 0", wire("float inputs:value2", "Row"),
             wire("float2 inputs:in1", "Lobby"), wire("float2 inputs:in2", "Bay"))
        node("Body", "ND_ifgreater_float", "float", wire("float inputs:value1", "Floors"), wire("float inputs:value2", "Row"),
             wire("float inputs:in1", "Facade"), "float inputs:in2 = 0")
        node("Style", "ND_ifgreater_float", "float", "float inputs:value1 = 0", wire("float inputs:value2", "Row"),
             "float inputs:in1 = \(WallLayer.lobby.rawValue)", wire("float inputs:in2", "Body"))

        node("Pixel", "ND_MTL_fwidth_vector2", "float2", wire("float2 inputs:p", "Bay"))
        component("Across", "Pixel", 0)
        component("Up", "Pixel", 1)
        node("Width", "ND_max_float", "float", wire("float inputs:in1", "Across"), wire("float inputs:in2", "Up"))
        node("Far", "ND_smoothstep_float", "float", wire("float inputs:in", "Width"), "float inputs:low = 0.35", "float inputs:high = 0.9")
        node("WallFar", "ND_smoothstep_float", "float", wire("float inputs:in", "Distance"), "float inputs:low = 45", "float inputs:high = 220")
        for name in ["Far", "WallFar"] {
            node(name + "Mip", "ND_multiply_float", "float", wire("float inputs:in1", name), "float inputs:in2 = 8")
        }
        // Take derivatives across the continuous bays, not the lobby transition.
        sample("Mask", "WindowUV", "Style", "FarMip", gradients: "Bay")
        sample("Masonry", "Face", "Grain", "WallFarMip", gradients: "Face")
        component("PaintWeight", "Mask", 0, width: 4)
        component("GlassWeight", "Mask", 1, width: 4)
        component("Pane", "Mask", 2, width: 4)
        component("Relief", "Masonry", 0, width: 4)
        node("GrainLight", "ND_add_float", "float", wire("float inputs:in1", "Relief"), "float inputs:in2 = 0.49803922")
        node("Trim", "ND_multiply_float", "float", wire("float inputs:in1", "PaintWeight"), "float inputs:in2 = 1.9921875")
        node("Light", "ND_multiply_float", "float", wire("float inputs:in1", "Trim"), wire("float inputs:in2", "GrainLight"))
        node("Paint", "ND_multiply_color3FA", "color3f", wire("color3f inputs:in1", "Color"), wire("float inputs:in2", "Light"))
        node("Glass", "ND_multiply_color3FA", "color3f", wire("color3f inputs:in1", "Tint"), wire("float inputs:in2", "GlassWeight"))
        node("Windows", "ND_add_color3", "color3f", wire("color3f inputs:in1", "Paint"), wire("color3f inputs:in2", "Glass"))
        node("Roughness", "ND_mix_float", "float", wire("float inputs:bg", "Matte"), "float inputs:fg = 0.19", wire("float inputs:mix", "Pane"))
        node("Metal", "ND_multiply_float", "float", wire("float inputs:in1", "Pane"), "float inputs:in2 = 0.38")
        node("Glint", "ND_mix_float", "float", "float inputs:bg = 0.5", "float inputs:fg = 0.95", wire("float inputs:mix", "Pane"))
        return source
    }
}
