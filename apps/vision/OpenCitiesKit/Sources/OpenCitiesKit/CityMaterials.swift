import Foundation
import RealityKit
import ImageIO

@MainActor
public struct CityMaterials {
    private static let horizon = SIMD3<Float>(0.93, 0.92, 0.86)
    static var highlight: UnlitMaterial {
        var material = UnlitMaterial(color: .init(red: 0.05, green: 0.9, blue: 1, alpha: 1))
        material.blending = .transparent(opacity: 0.8)
        material.faceCulling = .none
        return material
    }

    private let color, facade, pavement: ShaderGraphMaterial
    private let water: ShaderGraphMaterial
    private var aerial: PhysicallyBasedMaterial?
    let photo: Manifest.Photo?

    public static func standard(groundUV: Manifest.Photo? = nil) async throws -> CityMaterials {
        try await standard(groundUV: groundUV, wallTexture: WallMaterial.texture, groundTexture: GroundGrain.texture)
    }

    static func standard(groundUV: Manifest.Photo?, wallTexture: @MainActor () async throws -> TextureResource,
                         groundTexture: @MainActor () async throws -> TextureResource) async throws -> CityMaterials {
        // Both packed layouts keep the original RGBA in the .color semantic.
        let color = try await step("color graph") { try await graph() }
        let water = try await detail("water", fallback: color) { try await sea() }
        let facade = try await detail("wall", fallback: color) {
            var material = try await step("wall graph") { try await graph(windows: true) }
            let pattern = try await step("wall texture", wallTexture)
            try await step("wall bind pattern") {
                try material.setParameter(name: "pattern", value: .textureResource(pattern))
            }
            return material
        }
        let pavement = try await detail("ground", fallback: color) {
            var material = try await step("ground graph") { try await graph(grain: true) }
            let grain = try await step("ground texture", groundTexture)
            try await step("ground bind grain") { try GroundGrain.bind(&material, texture: grain) }
            return material
        }
        CityTrace.mark("materials ready")
        return CityMaterials(color: color, facade: facade, pavement: pavement, water: water, photo: groundUV)
    }

    private static func step<T>(_ name: String, _ make: @MainActor () async throws -> T) async throws -> T {
        CityTrace.mark("materials \(name) begin")
        do {
            let value = try await make()
            CityTrace.mark("materials \(name) ready")
            return value
        } catch {
            let ns = error as NSError
            let message = "materials \(name) FAILED: \(String(reflecting: error)); \(ns.domain) \(ns.code) \(ns.userInfo)"
            CityTrace.mark(message)
            NSLog("OpenCities %@", message)
            throw error
        }
    }

    private static func detail(_ name: String, fallback: ShaderGraphMaterial,
                               _ make: @MainActor () async throws -> ShaderGraphMaterial) async throws -> ShaderGraphMaterial {
        do {
            return try await make()
        } catch {
            try Task.checkCancellation()
            if error is CancellationError { throw error }
            CityTrace.mark("materials \(name) FALLBACK to vertex color")
            NSLog("OpenCities materials %@ FALLBACK to vertex color", name)
            return fallback
        }
    }

    public func withPhotos(_ photos: [(Manifest.Photo, Data)]) async throws -> CityMaterials {
        var result = self
        if !photos.isEmpty {
            let image = try await Task.detached { try Self.atlas(photos) }.value
            let texture = try await TextureResource(image: image, options: .init(semantic: .color))
            var ground = PhysicallyBasedMaterial()
            ground.baseColor = .init(texture: .init(texture))
            ground.roughness = 1.0
            ground.faceCulling = .none
            result.aerial = ground
        }
        return result
    }

    public func applyGround(to city: Entity) {
        guard let aerial else { return }
        for case let model as ModelEntity in city.children where model.name == MaterialKind.ground.rawValue {
            model.model?.materials = [aerial]
        }
    }

    // Tree and traffic prototypes reuse .green but have no ground UVs.
    func material(_ kind: MaterialKind, tile: Bool = false) -> any RealityKit.Material {
        switch kind {
        case .water: return water
        case .buildings, .landmarks: return facade
        case .ground: return aerial.map { $0 as any RealityKit.Material } ?? pavement
        case .green: return tile ? pavement : color
        case .sand, .piers, .roads, .bridges: return pavement
        }
    }

    // The local water texture repeats every 120 m, sliding at 0.6 m/s.
    nonisolated static let waterUV = Manifest.Photo(file: "", bounds: [0, 0, 120, 120])

    private nonisolated static func ripples() throws -> CGImage {
        let context = try canvas(256)
        for y in 0 ..< 256 {
            for x in 0 ..< 256 {
                let u = Double(x) * .pi / 128, v = Double(y) * .pi / 128
                let ripple = sin(9 * v + 2 * sin(3 * u)) + 0.6 * sin(17 * v + 4 * u)
                context.setFillColor(red: 0.20 + ripple * 0.025, green: 0.47 + ripple * 0.03,
                                     blue: 0.57 + ripple * 0.03, alpha: 1)
                context.fill(CGRect(x: x, y: y, width: 1, height: 1))
            }
        }
        guard let image = context.makeImage() else { throw GLBError("Water texture failed") }
        return image
    }

    private static func sea() async throws -> ShaderGraphMaterial {
        let image = try await step("water image") { try await Task.detached { try ripples() }.value }
        let texture = try await step("water texture") {
            try await TextureResource(image: image, options: .init(semantic: .color))
        }
        var sea = try await step("water graph") { try await graph(roughness: 0.32, water: true) }
        try await step("water bind pattern") {
            try sea.setParameter(name: "pattern", value: .textureResource(texture))
        }
        return sea
    }

    public static func waterMotion(in city: Entity, enabled: Bool) {
        for case let entity as ModelEntity in city.children where entity.name == MaterialKind.water.rawValue {
            guard var water = entity.model?.materials.first as? ShaderGraphMaterial else { continue }
            try? water.setParameter(name: "drift", value: .simd2Float(enabled ? [0, 0.005] : .zero))
            entity.model?.materials = [water]
        }
    }

    public static func flightHaze(in group: Entity, enabled: Bool) {
        for case let entity as ModelEntity in group.children {
            guard var material = entity.model?.materials.first as? ShaderGraphMaterial else { continue }
            do {
                try material.setParameter(name: "flight", value: .float(enabled ? 1 : 0))
                entity.model?.materials = [material]
            } catch {
                NSLog("OpenCities haze: %@", error.localizedDescription)
                return
            }
        }
    }

    /// One procedural environment for both the visible sky and diffuse fill.
    public static func sky() -> ModelEntity {
        var fallback = UnlitMaterial(color: .init(red: 0.62, green: 0.77, blue: 0.92, alpha: 1))
        fallback.faceCulling = .none
        return ModelEntity(mesh: .generateSphere(radius: 1800), materials: [fallback])
    }

    public static func daylight(in root: Entity, city: Entity, sky: ModelEntity) async throws {
        let sun = DirectionalLight()
        sun.light.intensity = 3_600
        sun.look(at: .zero, from: [-1.4, 1.8, 1], relativeTo: nil)
        root.addChild(sun)
        let context = try canvas(512)
        let colors = [CGColor(red: 0.37, green: 0.34, blue: 0.30, alpha: 1),
                      CGColor(red: CGFloat(horizon.x), green: CGFloat(horizon.y), blue: CGFloat(horizon.z), alpha: 1),
                      CGColor(red: 0.45, green: 0.69, blue: 0.93, alpha: 1),
                      CGColor(red: 0.18, green: 0.42, blue: 0.78, alpha: 1)]
        guard let gradient = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB),
                                        colors: colors as CFArray, locations: [0, 0.5, 0.65, 1])
        else { throw GLBError("Sky gradient failed") }
        context.drawLinearGradient(gradient, start: .init(x: 0, y: 256), end: .init(x: 0, y: 512), options: [])
        guard let image = context.makeImage()?.cropping(to: CGRect(x: 0, y: 0, width: 512, height: 256))
        else { throw GLBError("Sky texture failed") }
        var material = UnlitMaterial()
        material.faceCulling = .none
        let texture = try await TextureResource(image: image, options: .init(semantic: .color))
        material.color = .init(texture: .init(texture))
        sky.model?.materials = [material]
        let environment = try await EnvironmentResource(equirectangular: image)
        root.components.set(ImageBasedLightComponent(source: .single(environment), intensityExponent: -0.3))
        city.components.set(ImageBasedLightReceiverComponent(imageBasedLight: root))
    }

    private nonisolated static func canvas(_ side: Int) throws -> CGContext {
        guard let context = CGContext(data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: 0,
                                      space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        else { throw GLBError("Could not allocate texture") }
        return context
    }

    /// Composite in map space, widest first. Feather each inset through a narrow band.
    private nonisolated static func atlas(_ photos: [(Manifest.Photo, Data)]) throws -> CGImage {
        let side: CGFloat = 1024
        let context = try canvas(Int(side))
        let outer = photos.last!.0
        for (photo, data) in photos.reversed() {
            guard let source = CGImageSourceCreateWithData(data as CFData, nil),
                  let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
            else { throw GLBError("ImageIO could not read \(photo.file)") }
            let a = outer.uv([photo.bounds[0], photo.bounds[1]])
            let b = outer.uv([photo.bounds[2], photo.bounds[3]])
            let rect = CGRect(x: CGFloat(a.x) * side, y: CGFloat(1 - b.y) * side,
                              width: CGFloat(b.x - a.x) * side, height: CGFloat(b.y - a.y) * side)
            let bands = photo.file == outer.file ? 1 : 8
            for band in 0 ..< bands {
                context.saveGState()
                let inset = CGFloat(band) * min(rect.width, rect.height) * 0.005
                context.clip(to: rect.insetBy(dx: inset, dy: inset))
                context.setAlpha(1 / CGFloat(bands - band))
                context.draw(image, in: rect)
                context.restoreGState()
            }
        }
        guard let image = context.makeImage() else { throw GLBError("Ground texture failed") }
        return image
    }

    private static func graph(roughness: Float = 0.9, windows: Bool = false, water: Bool = false,
                              grain: Bool = false) async throws -> ShaderGraphMaterial {
        // The unlit sky texture is decoded from sRGB. Feed the same linear
        // light to emission, not sunlit albedo, before RealityKit tone mapping.
        func linear(_ x: Float) -> Float { pow((x + 0.055) / 1.055, 2.4) }
        let drift = """
        float2 inputs:drift = (0, 0)
        def Shader "Time" {
            uniform token info:id = "ND_time_float"
            float outputs:out
        }
        def Shader "Current" {
            uniform token info:id = "ND_multiply_vector2FA"
            float2 inputs:in1.connect = </Root/City.inputs:drift>
            float inputs:in2.connect = </Root/City/Time.outputs:out>
            float2 outputs:out
        }
        def Shader "Drift" {
            uniform token info:id = "ND_add_vector2"
            float2 inputs:in1.connect = </Root/City/UV.outputs:out>
            float2 inputs:in2.connect = </Root/City/Current.outputs:out>
            float2 outputs:out
        }
        """
        let pattern = """
        asset inputs:pattern
        def Shader "UV" {
            uniform token info:id = "ND_texcoord_vector2"
            int inputs:index = 0
            float2 outputs:out
        }
        def Shader "Image" {
            uniform token info:id = "ND_image_color3"
            asset inputs:file.connect = </Root/City.inputs:pattern>
            float2 inputs:texcoord.connect = </Root/City/Drift.outputs:out>
            string inputs:uaddressmode = "periodic"
            string inputs:vaddressmode = "periodic"
            color3f outputs:out
        }
        """
        let source = """
        #usda 1.0
        def Xform "Root" {
            def Material "City" {
                token outputs:mtlx:surface.connect = </Root/City/Surface.outputs:out>
                float inputs:flight = 0
                def Shader "Color" {
                    uniform token info:id = "ND_geomcolor_color3"
                    color3f outputs:out
                }
                \(water ? pattern : "")
                \(windows ? WallMaterial.graph : "")
                \(grain ? GroundGrain.graph(root: "City", base: "Color") : "")
                \(water ? drift : "")
                def Shader "World" {
                    uniform token info:id = "ND_position_vector3"
                    string inputs:space = "world"
                    float3 outputs:out
                }
                def Shader "Distance" {
                    uniform token info:id = "ND_magnitude_vector3"
                    float3 inputs:in.connect = </Root/City/World.outputs:out>
                    float outputs:out
                }
                def Shader "HazeStart" {
                    uniform token info:id = "ND_mix_float"
                    float inputs:bg = 120
                    float inputs:fg = 650
                    float inputs:mix.connect = </Root/City.inputs:flight>
                    float outputs:out
                }
                def Shader "Horizon" {
                    uniform token info:id = "ND_multiply_color3FA"
                    color3f inputs:in1 = (\(linear(horizon.x)), \(linear(horizon.y)), \(linear(horizon.z)))
                    float inputs:in2.connect = </Root/City/Haze.outputs:out>
                    color3f outputs:out
                }
                def Shader "Specular" {
                    uniform token info:id = "ND_mix_float"
                    float inputs:bg\(windows ? ".connect = </Root/City/Glint.outputs:out>" : " = 0.5")
                    float inputs:fg = 0
                    float inputs:mix.connect = </Root/City/Haze.outputs:out>
                    float outputs:out
                }
                def Shader "Haze" {
                    uniform token info:id = "ND_smoothstep_float"
                    float inputs:in.connect = </Root/City/Distance.outputs:out>
                    float inputs:low.connect = </Root/City/HazeStart.outputs:out>
                    float inputs:high = 1650
                    float outputs:out
                }
                def Shader "Atmosphere" {
                    uniform token info:id = "ND_mix_color3"
                    color3f inputs:bg.connect = </Root/City/\(windows ? "Windows" : water ? "Image" : grain ? "Detailed" : "Color").outputs:out>
                    color3f inputs:fg = (0, 0, 0)
                    float inputs:mix.connect = </Root/City/Haze.outputs:out>
                    color3f outputs:out
                }
                def Shader "Surface" {
                    uniform token info:id = "ND_realitykit_pbr_surfaceshader"
                    color3f inputs:baseColor.connect = </Root/City/Atmosphere.outputs:out>
                    color3f inputs:emissiveColor.connect = </Root/City/Horizon.outputs:out>
                    float inputs:specular.connect = </Root/City/Specular.outputs:out>
                    \(windows ? "float inputs:metallic.connect = </Root/City/Metal.outputs:out>" : "")
                    float inputs:roughness\(windows ? ".connect = </Root/City/Roughness.outputs:out>" : " = \(roughness)")
                    token outputs:out
                }
            }
        }
        """
        var material = try await ShaderGraphMaterial(named: "/Root/City", from: Data(source.utf8))
        material.faceCulling = .none
        return material
    }
}
