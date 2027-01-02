#if os(macOS)
import Foundation
import RealityKit
import simd
import Testing
@testable import OpenCitiesKit

private struct Picture {
    typealias Point = SIMD3<Float>
    static let width = 1600, height = 1000
    let name: String
    let eye, aim: Point
    let fov, depth: Float
    var building: String? = nil

    // Measured on SF street meshes in 88a210e7. Angles place the eye around
    // the visible wall, not the middle of a footprint or the tip of a roof.
    static func wall(_ subject: String, _ id: String, _ meters: Float, _ aim: Point,
                     _ azimuth: Float, _ rise: Float, _ fov: Float) -> Self {
        let a = azimuth * .pi / 180, b = rise * .pi / 180
        let offset = Point(cos(a) * cos(b), sin(b), sin(a) * cos(b))
        let beyond: Float = meters == 20 ? 70 : meters == 150 ? 260 : 500
        return Self(name: "\(subject)-\(Int(meters))", eye: aim + meters * offset, aim: aim,
                    fov: fov, depth: meters + beyond, building: id)
    }

    static let all: [Self] = [
        // 50 Fremont Center, Millennium Tower, Park Tower at Transbay.
        .wall("fremont", "w288716396", 20, [2414.35, 18.34, 1162.85], 165, -15, 42),
        .wall("fremont", "w288716396", 150, [2422, 100.34, 1170.5], 135, 10, 34),
        .wall("fremont", "w288716396", 500, [2422, 134.34, 1170.5], 135, 10, 23),
        .wall("millennium", "w72963089", 20, [2521.01, 11.67, 1184.28], 115, -15, 42),
        .wall("millennium", "w72963089", 150, [2512.82, 99.67, 1175.94], 155, 10, 34),
        .wall("millennium", "w72963089", 500, [2512.82, 99.67, 1175.94], 155, 10, 23),
        .wall("park", "w611390934", 20, [2661.35, 11.57, 1161.15], 195, -15, 42),
        .wall("park", "w611390934", 150, [2685.2, 133.57, 1194.2], 115, 10, 34),
        .wall("park", "w611390934", 500, [2685.2, 133.57, 1194.2], 115, 10, 23),
        // San Francisco Mint, Chinatown Public Health Center, Moscone Center Garage.
        .wall("mint", "w115944818", 20, [-247.01, 55.03, 3440.25], 155, -15, 42),
        .wall("mint", "w115944818", 150, [-244.8, 55.03, 3454.05], 135, 12, 25),
        .wall("mint", "w115944818", 500, [-244.8, 55.03, 3454.05], 135, 12, 9),
        .wall("chinatown", "w206652621", 20, [1155.67, 54.64, 418.55], 165, -15, 42),
        .wall("chinatown", "w206652621", 150, [1187.84, 56.64, 422.09], 45, 12, 20),
        .wall("chinatown", "w206652621", 500, [1187.84, 56.64, 422.09], 45, 12, 7),
        .wall("garage", "w24335195", 20, [2224.11, 18.55, 1826.39], 135, -15, 42),
        .wall("garage", "w24335195", 150, [2224.11, 21.55, 1826.39], 135, 12, 25),
        .wall("garage", "w24335195", 500, [2224.11, 21.55, 1826.39], 135, 12, 9),
        // Alamo Square's south edge and lawn, then 200 m above the map origin.
        Self(name: "street", eye: [-774, 78.7, 2820.75], aim: [-771, 77, 2821.8], fov: 44, depth: 25),
        Self(name: "grass", eye: [-771, 76.25, 2772], aim: [-768, 74.5, 2770], fov: 43, depth: 35),
        Self(name: "photo", eye: [0, 229.8, 0], aim: [-20, 25, -70], fov: 56, depth: 540),
    ]

    func entries(_ manifest: Manifest) -> [Manifest.Entry] {
        let forward = simd_normalize(aim - eye)
        let right = simd_normalize(simd_cross(forward, [0, 1, 0]))
        let up = simd_cross(right, forward)
        let vertical = tan(fov * .pi / 360)
        let horizontal = vertical * Float(Self.width) / Float(Self.height)
        let sides = [forward * vertical + up, forward * vertical - up,
                     forward * horizontal + right, forward * horizontal - right]
        return manifest.tiles.filter { entry in
            guard entry.tier == "street" else { return false }
            // Older SF manifests have no Y bounds. Include the tallest tower.
            let b = entry.bounds
            let low = Point(b[0], entry.heights?.first ?? -30, b[1])
            let high = Point(b[2], entry.heights?.last ?? 400, b[3])
            let center = (low + high) / 2 - eye, half = (high - low) / 2
            func furthest(_ n: Point) -> Float { simd_dot(center, n) + simd_dot(half, abs(n)) }
            return furthest(forward) >= 0 && furthest(-forward) >= -depth && sides.allSatisfy { furthest($0) >= 0 }
        }
    }

    func load(_ bake: Bake, entries: [Manifest.Entry]) async throws -> ([Tile], Float) {
        var tiles: [Tile] = []
        var ground: Float?
        for entry in entries {
            let data = try await Bake.fetch(entry.file, from: bake.base)
            let tile = try bake.manifest.decode(data, for: entry)
            if ground == nil { ground = tile.groundHeight(at: [eye.x, eye.z]) }
            tiles.append(tile)
        }
        if let building {
            let hit = BuildingIndex(tiles: tiles).pick(origin: eye, direction: aim - eye)
            guard let hit, hit.id == building, abs(hit.distance - simd_distance(aim, eye)) < 1
            else { throw GLBError("\(name): expected \(building), got \(hit?.id ?? "no building")") }
        }
        let floor = try #require(ground, "\(name): camera is outside the map")
        return (tiles, max(0, eye.y - floor - 1.6))
    }

    @MainActor
    func capture(_ bake: Bake, materials: CityMaterials, renderer: RealityRenderer,
                 camera: PerspectiveCamera, city: Entity, folder: URL) async throws {
        let entries = self.entries(bake.manifest)
        let triangles = entries.reduce(0) { $0 + $1.triangles }
        guard triangles <= 500_000 else { throw GLBError("\(name): \(triangles) triangles") }
        let (tiles, altitude) = try await load(bake, entries: entries)
        let model = try await CityBuilder.entity(for: tiles, materials: materials, collision: false)
        let photos = GroundPhotos()
        let plan = PhotoPlan(bake.manifest.photos, focus: [eye.x, eye.z], altitude: altitude)
        try await photos.update(plan, bake: bake) {}
        photos.apply(to: model, airborne: altitude > 35)
        CityMaterials.flightHaze(in: model, enabled: altitude > 35)

        // Distance in the app's materials is measured from the world origin.
        city.position = -eye
        city.addChild(model)
        defer { model.removeFromParent() }
        camera.look(at: aim - eye, from: .zero, relativeTo: nil)
        camera.camera.fieldOfViewOrientation = .vertical
        camera.camera.fieldOfViewInDegrees = fov
        var pixels = try await readPixels(renderer, width: Self.width, height: Self.height)
        try autoreleasepool {
            try writePNG(&pixels, width: Self.width, height: Self.height,
                         to: folder.appending(path: "\(name).png"), credit: bake.manifest.credit)
        }
        print("\(name) eye=\(eye) triangles=\(triangles) tiles=\(entries.map(\.file).joined(separator: ","))")
    }
}

@Test(.enabled(if: ProcessInfo.processInfo.environment["PICTURES_OUT"] != nil))
@MainActor func renderSFPictures() async throws {
    let env = ProcessInfo.processInfo.environment
    let folder = URL(filePath: try #require(env["PICTURES_OUT"]), directoryHint: .isDirectory)
    let root = URL(filePath: try #require(env["SPATIAL_ROOT"]), directoryHint: .isDirectory)
    let only = Set((env["PICTURES_ONLY"] ?? "").split(separator: ",").map(String.init))
    let selected = Picture.all.filter { picture in
        only.isEmpty || only.contains(picture.name) || only.contains { picture.name.hasPrefix($0 + "-") }
    }
    for name in only where !selected.contains(where: { $0.name == name || $0.name.hasPrefix(name + "-") }) {
        throw GLBError("Unknown PICTURES_ONLY name: \(name)")
    }
    let bake = try await Bake.open(root)
    let far = try #require(bake.manifest.photos.last)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let materials = try await CityMaterials.standard(groundUV: far)
    let renderer = try RealityRenderer()
    let scene = Entity(), city = Entity(), sky = CityMaterials.sky()
    scene.addChild(city)
    scene.addChild(sky)
    try await CityMaterials.daylight(in: scene, city: city, sky: sky)
    renderer.entities.append(scene)
    let camera = PerspectiveCamera()
    camera.camera.far = 10_000
    renderer.entities.append(camera)
    renderer.activeCamera = camera
    for picture in selected {
        try await picture.capture(bake, materials: materials, renderer: renderer, camera: camera, city: city, folder: folder)
    }
}
#endif
