import Foundation
import ImageIO
import Metal
import RealityKit
import simd

/// Reserve the two fallback slots; spend the other four on the finest available pages.
public struct PhotoPlan: Equatable, Sendable {
    static let detailLimit = 4
    public let files: [String]

    public init(_ photos: [Manifest.Photo], focus: SIMD2<Float>, altitude: Float = 0,
                tableZoom: Float? = nil, previous: Set<String> = []) {
        var candidates: [(file: String, rank: Int, score: Float)] = []
        for photo in photos.dropLast(2) {
            let held = previous.contains(photo.file)
            if let tableZoom, tableZoom < (held ? 6 : 8) { continue }
            let b = photo.bounds
            let nearest = simd_clamp(focus, SIMD2(b[0], b[1]), SIMD2(b[2], b[3]))
            let delta = nearest - focus
            let distance = simd_length(SIMD3(delta.x, altitude, delta.y))
            // More than one 65 m flight update of slack at the edge and at a tie.
            let score = distance - (held ? 100 : 0)
            let rank = photo.band == .far ? 2 : photo.band == .mid ? 1 : 0
            if score <= 300 { candidates.append((photo.file, rank, score)) }
        }
        candidates.sort {
            if $0.rank != $1.rank { return $0.rank < $1.rank }
            return $0.score == $1.score ? $0.file < $1.file : $0.score < $1.score
        }
        // Composite coarse to fine. Moving within the same set shouldn't restart the task.
        let selected = candidates.prefix(Self.detailLimit).sorted {
            $0.rank == $1.rank ? $0.file < $1.file : $0.rank > $1.rank
        }
        files = photos.suffix(2).reversed().map(\.file) + selected.map(\.file)
    }
}

extension Manifest.Photo {
    /// Mask in far UV space, so neighbours compare the exact same boundary
    /// instead of independently rounding the two local UV transforms.
    func mask(in outer: Manifest.Photo, neighbours: [Manifest.Photo]) ->
        (low: SIMD2<Float>, high: SIMD2<Float>, skipLow: SIMD2<Float>, skipHigh: SIMD2<Float>) {
        let b = bounds
        var skipLow = SIMD2<Float>.zero, skipHigh = SIMD2<Float>.zero
        for other in neighbours where other.band == band {
            let a = other.bounds
            if a[1] == b[1], a[3] == b[3] {
                if a[2] == b[0] { skipLow.x = 1 }
                if a[0] == b[2] { skipHigh.x = 1 }
            }
            if a[0] == b[0], a[2] == b[2] {
                if a[1] == b[3] { skipLow.y = 1 }
                if a[3] == b[1] { skipHigh.y = 1 }
            }
        }
        let min = outer.uv([b[0], b[1]]), max = outer.uv([b[2], b[3]])
        return ([min.x, 1 - max.y], [max.x, 1 - min.y], skipLow, skipHigh)
    }

    /// CityBuilder writes far-page UVs with V pointing north.
    func transform(from outer: Manifest.Photo) -> (scale: SIMD2<Float>, offset: SIMD2<Float>) {
        let low = uv([outer.bounds[0], outer.bounds[1]])
        let high = uv([outer.bounds[2], outer.bounds[3]])
        return (high - low, [low.x, 1 - high.y])
    }
}

/// One material on the original terrain. Never draw a second ground surface.
@MainActor
public final class GroundPhotos {
    private var textures: [String: TextureResource] = [:]
    private var material: ShaderGraphMaterial?
    private var flightHaze = false
    private var base: URL?
    public private(set) var requested: Set<String> = []

    public init() {}

    public func apply(to city: Entity, airborne: Bool) {
        guard !textures.isEmpty else { return }
        if flightHaze != airborne {
            try? material?.setParameter(name: "flight", value: .float(airborne ? 1 : 0))
            flightHaze = airborne
        }
        guard let material else { return }
        for case let model as ModelEntity in city.children where model.name == MaterialKind.ground.rawValue {
            model.model?.materials = [material]
        }
    }

    public func update(_ plan: PhotoPlan, bake: Bake, publish: @MainActor () async throws -> Void) async throws {
        try Task.checkCancellation()
        if base != bake.base {
            textures.removeAll()
            material = nil
            flightHaze = false
            base = bake.base
        }
        requested = Set(plan.files)
        let pages = plan.files.compactMap { file in bake.manifest.photos.first { $0.file == file } }
        guard let far = pages.first else { return }
        if material == nil {
            var graph = try await ShaderGraphMaterial(named: "/Root/Ground", from: Data(Graph.source.utf8))
            let grain = try await GroundGrain.texture()
            try Task.checkCancellation()
            try GroundGrain.bind(&graph, texture: grain)
            graph.faceCulling = .none
            material = graph
        }
        // Remove old bindings on every visible tile before allocating replacements.
        // Repeat on cancellation in case the previous publication stopped partway.
        textures = textures.filter { requested.contains($0.key) }
        if textures[far.file] != nil {
            try bind(pages, far: far)
            try await publish()
        }
        var changed = false
        for (index, page) in pages.enumerated() where textures[page.file] == nil {
            try Task.checkCancellation()
            do {
                let image = try await Self.decode(page, bake: bake)
                try Task.checkCancellation()
                let texture = try await TextureResource(image: image, options: .init(
                    semantic: .color, mipmapsMode: .allocateAndGenerateAll))
                try Task.checkCancellation()
                textures[page.file] = texture
            } catch {
                try Task.checkCancellation()
                if page.file == far.file { throw error }
                NSLog("OpenCities falling back for %@: %@", page.file, String(describing: error))
                continue
            }
            changed = true
            if index < 2 {
                try bind(pages, far: far)
                try await publish()
                changed = false
            }
        }
        if changed {
            try Task.checkCancellation()
            try bind(pages, far: far)
            try await publish()
        }
    }

    private enum Graph {
        static func minimum(_ label: String, _ i: Int) -> String {
            """
            def Shader "\(label)Nearest\(i)" {
                uniform token info:id = "ND_min_vector2"
                float2 inputs:in1.connect = </Root/Ground/\(label)Low\(i).outputs:out>
                float2 inputs:in2.connect = </Root/Ground/\(label)High\(i).outputs:out>
                float2 outputs:out
            }
            def Shader "\(label)U\(i)" {
                uniform token info:id = "ND_dotproduct_vector2"
                float2 inputs:in1.connect = </Root/Ground/\(label)Nearest\(i).outputs:out>
                float2 inputs:in2 = (1, 0)
                float outputs:out
            }
            def Shader "\(label)V\(i)" {
                uniform token info:id = "ND_dotproduct_vector2"
                float2 inputs:in1.connect = </Root/Ground/\(label)Nearest\(i).outputs:out>
                float2 inputs:in2 = (0, 1)
                float outputs:out
            }
            def Shader "\(label)Edge\(i)" {
                uniform token info:id = "ND_min_float"
                float inputs:in1.connect = </Root/Ground/\(label)U\(i).outputs:out>
                float inputs:in2.connect = </Root/Ground/\(label)V\(i).outputs:out>
                float outputs:out
            }
            """
        }

        static func layer(_ i: Int) -> String {
            """
            asset inputs:page\(i)
            float2 inputs:scale\(i) = (0, 0)
            float2 inputs:offset\(i) = (-1, -1)
            def Shader "Scale\(i)" {
                uniform token info:id = "ND_multiply_vector2"
                float2 inputs:in1.connect = </Root/Ground/UV.outputs:out>
                float2 inputs:in2.connect = </Root/Ground.inputs:scale\(i)>
                float2 outputs:out
            }
            def Shader "UV\(i)" {
                uniform token info:id = "ND_add_vector2"
                float2 inputs:in1.connect = </Root/Ground/Scale\(i).outputs:out>
                float2 inputs:in2.connect = </Root/Ground.inputs:offset\(i)>
                float2 outputs:out
            }
            def Shader "Image\(i)" {
                uniform token info:id = "ND_image_color3"
                asset inputs:file.connect = </Root/Ground.inputs:page\(i)>
                float2 inputs:texcoord.connect = </Root/Ground/UV\(i).outputs:out>
                string inputs:uaddressmode = "clamp"
                string inputs:vaddressmode = "clamp"
                color3f outputs:out
            }
            float2 inputs:low\(i) = (2, 2)
            float2 inputs:high\(i) = (3, 3)
            float2 inputs:skipLow\(i) = (0, 0)
            float2 inputs:skipHigh\(i) = (0, 0)
            float inputs:width\(i) = 0.01
            def Shader "Low\(i)" {
                uniform token info:id = "ND_subtract_vector2"
                float2 inputs:in1.connect = </Root/Ground/UV.outputs:out>
                float2 inputs:in2.connect = </Root/Ground.inputs:low\(i)>
                float2 outputs:out
            }
            def Shader "High\(i)" {
                uniform token info:id = "ND_subtract_vector2"
                float2 inputs:in1.connect = </Root/Ground.inputs:high\(i)>
                float2 inputs:in2.connect = </Root/Ground/UV.outputs:out>
                float2 outputs:out
            }
            \(minimum("", i))
            def Shader "OuterLow\(i)" {
                uniform token info:id = "ND_add_vector2"
                float2 inputs:in1.connect = </Root/Ground/Low\(i).outputs:out>
                float2 inputs:in2.connect = </Root/Ground.inputs:skipLow\(i)>
                float2 outputs:out
            }
            def Shader "OuterHigh\(i)" {
                uniform token info:id = "ND_add_vector2"
                float2 inputs:in1.connect = </Root/Ground/High\(i).outputs:out>
                float2 inputs:in2.connect = </Root/Ground.inputs:skipHigh\(i)>
                float2 outputs:out
            }
            \(minimum("Outer", i))
            def Shader "Fade\(i)" {
                uniform token info:id = "ND_smoothstep_float"
                float inputs:in.connect = </Root/Ground/OuterEdge\(i).outputs:out>
                float inputs:low = 0
                float inputs:high.connect = </Root/Ground.inputs:width\(i)>
                float outputs:out
            }
            def Shader "Inside\(i)" {
                uniform token info:id = "ND_ifgreater_float"
                float inputs:value1 = 0
                float inputs:value2.connect = </Root/Ground/Edge\(i).outputs:out>
                float inputs:in1 = 0
                float inputs:in2.connect = </Root/Ground/Fade\(i).outputs:out>
                float outputs:out
            }
            def Shader "Layer\(i)" {
                uniform token info:id = "ND_mix_color3"
                color3f inputs:bg.connect = </Root/Ground/Layer\(i - 1).outputs:out>
                color3f inputs:fg.connect = </Root/Ground/Image\(i).outputs:out>
                float inputs:mix.connect = </Root/Ground/Inside\(i).outputs:out>
                color3f outputs:out
            }
            """
        }

        static let source: String = {
            let count = PhotoPlan.detailLimit + 1
            // Match the city's flight haze and linear horizon, including on replacement tiles.
            func linear(_ x: Float) -> Float { pow((x + 0.055) / 1.055, 2.4) }
            return """
            #usda 1.0
            def Xform "Root" {
                def Material "Ground" {
                    token outputs:mtlx:surface.connect = </Root/Ground/Surface.outputs:out>
                    float inputs:flight = 0
                    asset inputs:page0
                    def Shader "UV" {
                        uniform token info:id = "ND_texcoord_vector2"
                        int inputs:index = 0
                        float2 outputs:out
                    }
                    def Shader "Layer0" {
                        uniform token info:id = "ND_image_color3"
                        asset inputs:file.connect = </Root/Ground.inputs:page0>
                        float2 inputs:texcoord.connect = </Root/Ground/UV.outputs:out>
                        string inputs:uaddressmode = "clamp"
                        string inputs:vaddressmode = "clamp"
                        color3f outputs:out
                    }
                    \((1...count).map { layer($0) }.joined(separator: "\n"))
                    \(GroundGrain.graph(root: "Ground", base: "Layer\(count)"))
                    def Shader "World" {
                        uniform token info:id = "ND_position_vector3"
                        string inputs:space = "world"
                        float3 outputs:out
                    }
                    def Shader "Distance" {
                        uniform token info:id = "ND_magnitude_vector3"
                        float3 inputs:in.connect = </Root/Ground/World.outputs:out>
                        float outputs:out
                    }
                    def Shader "Start" {
                        uniform token info:id = "ND_mix_float"
                        float inputs:bg = 120
                        float inputs:fg = 650
                        float inputs:mix.connect = </Root/Ground.inputs:flight>
                        float outputs:out
                    }
                    def Shader "Haze" {
                        uniform token info:id = "ND_smoothstep_float"
                        float inputs:in.connect = </Root/Ground/Distance.outputs:out>
                        float inputs:low.connect = </Root/Ground/Start.outputs:out>
                        float inputs:high = 1650
                        float outputs:out
                    }
                    def Shader "Horizon" {
                        uniform token info:id = "ND_multiply_color3FA"
                        color3f inputs:in1 = (\(linear(0.93)), \(linear(0.92)), \(linear(0.86)))
                        float inputs:in2.connect = </Root/Ground/Haze.outputs:out>
                        color3f outputs:out
                    }
                    def Shader "Atmosphere" {
                        uniform token info:id = "ND_mix_color3"
                        color3f inputs:bg.connect = </Root/Ground/Detailed.outputs:out>
                        color3f inputs:fg = (0, 0, 0)
                        float inputs:mix.connect = </Root/Ground/Haze.outputs:out>
                        color3f outputs:out
                    }
                    def Shader "Surface" {
                        uniform token info:id = "ND_realitykit_pbr_surfaceshader"
                        color3f inputs:baseColor.connect = </Root/Ground/Atmosphere.outputs:out>
                        color3f inputs:emissiveColor.connect = </Root/Ground/Horizon.outputs:out>
                        float inputs:specular = 0
                        float inputs:roughness = 1
                        token outputs:out
                    }
                }
            }
            """
        }()
    }

    private nonisolated static func decode(_ page: Manifest.Photo, bake: Bake) async throws -> CGImage {
        let data = try await bake.photo(page)
        try Task.checkCancellation()
        let options = [kCGImageSourceShouldCacheImmediately as String: true] as CFDictionary
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateImageAtIndex(source, 0, options),
              image.width <= 1024, image.height <= 1024 else { throw GLBError("Invalid photo: \(page.file)") }
        return image
    }

    private func bind(_ pages: [Manifest.Photo], far: Manifest.Photo) throws {
        guard var graph = material, let fallback = textures[far.file] else { return }
        let descriptor = MTLSamplerDescriptor()
        descriptor.minFilter = .linear
        descriptor.magFilter = .linear
        descriptor.mipFilter = .linear
        descriptor.maxAnisotropy = 8
        descriptor.sAddressMode = .clampToEdge
        descriptor.tAddressMode = .clampToEdge
        let sampler = MaterialParameters.Texture.Sampler(descriptor)
        let loaded = pages.dropFirst(2).filter { textures[$0.file] != nil }
        for i in 0..<(PhotoPlan.detailLimit + 2) {
            let page = i < pages.count ? pages[i] : far
            let texture = textures[page.file]
            try graph.setParameter(name: "page\(i)", value: .texture(.init(texture ?? fallback, sampler: sampler)))
            guard i > 0 else { continue }
            // Park unused slots outside their feather masks, sharing the far texture.
            let uv = page.transform(from: far)
            let enabled = texture != nil && page.file != far.file
            let mask = page.mask(in: far, neighbours: i == 1 ? [] : loaded)
            try graph.setParameter(name: "low\(i)", value: .simd2Float(enabled ? mask.low : [2, 2]))
            try graph.setParameter(name: "high\(i)", value: .simd2Float(enabled ? mask.high : [3, 3]))
            try graph.setParameter(name: "skipLow\(i)", value: .simd2Float(mask.skipLow))
            try graph.setParameter(name: "skipHigh\(i)", value: .simd2Float(mask.skipHigh))
            try graph.setParameter(name: "width\(i)", value: .float((mask.high.x - mask.low.x) * (i == 1 ? 0.04 : 0.01)))
            try graph.setParameter(name: "scale\(i)", value: .simd2Float(enabled ? uv.scale : .zero))
            try graph.setParameter(name: "offset\(i)", value: .simd2Float(enabled ? uv.offset : [-1, -1]))
        }
        material = graph
    }
}
