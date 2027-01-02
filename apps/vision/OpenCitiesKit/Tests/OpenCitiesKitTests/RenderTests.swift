#if os(macOS)
import AppKit
import Metal
import RealityKit
import Testing
@testable import OpenCitiesKit

/// Renders offscreen with RealityKit on the Mac, the closest check there is without visionOS.
@MainActor
func render(_ entity: Entity, camera position: SIMD3<Float>, target: SIMD3<Float>, size: Int) async throws -> [UInt8] {
    let renderer = try RealityRenderer()
    renderer.entities.append(entity)
    let camera = PerspectiveCamera()
    camera.look(at: target, from: position, relativeTo: nil)
    camera.camera.far = 10_000
    renderer.entities.append(camera)
    renderer.activeCamera = camera
    let sun = DirectionalLight()
    sun.light.intensity = 4000
    sun.look(at: .zero, from: [1, 2, 1.5], relativeTo: nil)
    renderer.entities.append(sun)
    renderer.cameraSettings.colorBackground = .color(CGColor(red: 0, green: 0, blue: 0, alpha: 1))
    return try await readPixels(renderer, width: size, height: size)
}

@MainActor
func readPixels(_ renderer: RealityRenderer, width: Int, height: Int) async throws -> [UInt8] {
    let device = try #require(MTLCreateSystemDefaultDevice())
    let descriptor = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .bgra8Unorm_srgb, width: width, height: height, mipmapped: false)
    descriptor.usage = [.renderTarget, .shaderRead]
    descriptor.storageMode = .shared
    let texture = try #require(device.makeTexture(descriptor: descriptor))
    let output = try RealityRenderer.CameraOutput(.singleProjection(colorTexture: texture))
    // A few frames: materials compile on the first ones.
    for _ in 0 ..< 3 {
        try renderer.updateAndRender(deltaTime: 0.1, cameraOutput: output)
        try await Task.sleep(for: .milliseconds(200))
    }
    // Don't read or release a large target while Metal is still writing it.
    try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, any Error>) in
        do {
            try renderer.updateAndRender(deltaTime: 0.1, cameraOutput: output, onComplete: { _ in done.resume() })
        } catch {
            done.resume(throwing: error)
        }
    }
    var pixels = [UInt8](repeating: 0, count: width * height * 4)
    texture.getBytes(&pixels, bytesPerRow: width * 4, from: MTLRegionMake2D(0, 0, width, height), mipmapLevel: 0)
    return pixels
}

@Test(.enabled(if: ProcessInfo.processInfo.environment["OPENCITIES_RENDER"] != nil))
@MainActor func failedTexturesKeepPackedTilesAndFlightHaze() async throws {
    let materials = try await CityMaterials.standard(groundUV: nil, wallTexture: {
        throw GLBError("Invalid array")
    }, groundTexture: {
        throw GLBError("Invalid grain")
    })
    let (_, tile) = try golden()
    let city = try await CityBuilder.entity(for: [tile], materials: materials)
    CityMaterials.flightHaze(in: city, enabled: true)
    for kind in [MaterialKind.buildings, .ground] {
        let model = try #require(city.findEntity(named: kind.rawValue) as? ModelEntity)
        let graph = try #require(model.model?.materials.first as? ShaderGraphMaterial)
        #expect(Set(graph.parameterNames) == ["flight"])
        guard case .float(1) = graph.getParameter(name: "flight") else {
            Issue.record("Fallback lost flight haze for \(kind)")
            continue
        }
    }
}

@Test(.enabled(if: ProcessInfo.processInfo.environment["OPENCITIES_RENDER"] != nil))
@MainActor func rendersWindowsOnTheGoldenFacade() async throws {
    let (_, tile) = try golden()
    let materials = try await CityMaterials.standard()
    let ground = try #require(materials.material(.ground) as? ShaderGraphMaterial)
    #expect(ground.parameterNames.contains("grain"))
    let city = try await CityBuilder.entity(for: [tile], materials: materials)
    let size = 256
    var pixels = try await render(city, camera: [-27, 10, -3], target: [-27, 10, -10], size: size)
    // A single scanline can land on the masonry between fitted floors.
    // Require repeated window/stone contrast across a band of the wall.
    var windowRows = 0
    for y in 64 ..< 192 {
        let row = (68 ..< 188).map { pixels[(y * size + $0) * 4 + 2] }
        if Int(row.max()!) - Int(row.min()!) > 20 { windowRows += 1 }
    }
    #expect(windowRows > 32)
    await CityBuilder.highlight(BuildingIndex(tiles: [tile]).triangles(id: "w1"), on: city, offset: 0.05)
    #expect(city.findEntity(named: CityBuilder.highlightName) != nil)
    await CityBuilder.highlight([], on: city, offset: 0.05)
    #expect(city.findEntity(named: CityBuilder.highlightName) == nil)
    guard let path = ProcessInfo.processInfo.environment["OPENCITIES_RENDER"] else { return }
    try writePNG(&pixels, width: size, height: size, to: URL(filePath: path))
}

@MainActor
func writePNG(_ pixels: inout [UInt8], width: Int, height: Int, to url: URL, credit: String? = nil) throws {
    let image = pixels.withUnsafeMutableBytes { buffer in
        let context = CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8,
                                bytesPerRow: width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        if let credit, let context {
            NSGraphicsContext.saveGraphicsState()
            defer { NSGraphicsContext.restoreGraphicsState() }
            NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
            let label = NSAttributedString(string: credit, attributes: [
                .font: NSFont.systemFont(ofSize: 12), .foregroundColor: NSColor.white,
                .backgroundColor: NSColor.black.withAlphaComponent(0.7),
            ])
            label.draw(in: CGRect(x: 8, y: 4, width: width - 16, height: 48))
        }
        return context?.makeImage()
    }
    let png = NSBitmapImageRep(cgImage: try #require(image)).representation(using: .png, properties: [:])
    try #require(png).write(to: url)
}
#endif
