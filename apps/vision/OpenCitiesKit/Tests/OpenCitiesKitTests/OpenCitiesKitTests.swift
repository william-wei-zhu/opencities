import Foundation
import simd
import Testing
@testable import OpenCitiesKit

private struct Block: FlightSurface {
    func ground(at p: SIMD2<Float>) -> Float? { abs(p.x) < 100 ? 0 : nil }
    func roof(at p: SIMD2<Float>) -> Float? { (2 ... 2.3).contains(p.x) ? 6 : nil }
}

@Test func pullingTheCityMovesTheViewerTheOtherWay() {
    let hand = SIMD3<Float>(0.2, 1, -0.5)
    let start = SIMD3<Float>(-20, 0, 0)
    func move(_ drag: SIMD3<Float>, turned: Bool = false) -> Flight {
        let offset = Flight.pull(from: hand, to: hand + drag)
        var flight = Flight(at: start)
        if turned { flight.turn(right: true) }
        var hop = flight
        hop.hop(offset: offset, over: Block())
        for _ in 0..<20 { flight.step(seconds: 0.05, offset: offset, boost: false, over: Block()) }
        #expect(simd_dot(simd_normalize(hop.position - start), simd_normalize(flight.position - start)) > 0.999)
        return flight
    }

    #expect(move([0, 0, 0.2]).position.z < 0)
    #expect(move([-0.2, 0, 0]).position.x > start.x)
    let turned = move([0, 0, 0.2], turned: true)
    #expect(turned.position.x > start.x && turned.position.z < 0)

    var airborne = move([0, -0.2, 0])
    #expect(airborne.altitude > 0)
    let raise = Flight.pull(from: hand, to: hand + [0, 0.2, 0])
    for frame in 0..<120 {
        airborne.step(seconds: 0.05, offset: raise, boost: false, over: Block())
        #expect(airborne.position.y >= 0)
        if frame >= 100 { #expect(airborne.altitude == 0 && airborne.position.y == 0) }
    }
}

@Test func sweptMovementStopsAtWallsAndMissingTerrain() {
    var f = Flight(at: .zero)
    f.hop(offset: [0.2, 0, 0], over: Block())
    #expect(f.position.x < 2)
    f.travel(to: [2.1, 0], over: Block(), instantly: true)
    #expect(f.position.x < 2)
    f.hop(offset: [0, 0.2, 0], over: Block())
    f.hop(offset: [0.2, 0, 0], over: Block())
    #expect(f.position.x > 3)
    f.travel(to: [99, 0], over: Block(), instantly: true)
    f.hop(offset: [0.2, 0, 0], over: Block())
    #expect(f.position.x < 100)
}

let fixture = ProcessInfo.processInfo.environment["OPENCITIES_SPATIAL_FIXTURE"].map { URL(filePath: $0) }
    ?? URL(filePath: #filePath).deletingLastPathComponent()
        .appending(path: "../Fixtures").standardized

func golden() throws -> (Manifest, Tile) {
    let m = try Manifest.load(from: fixture.appending(path: "manifest.json"))
    let entry = try #require(m.tiles.first)
    return try (m, m.decode(Data(contentsOf: fixture.appending(path: entry.file)), for: entry))
}

@Test func readsSpatialV2() throws {
    let (manifest, tile) = try golden()
    #expect(manifest.elevation == 13)
    #expect(manifest.extent.min == [-80, -80])
    #expect(tile.groundHeight(at: .zero) == 0)
    #expect(Set(tile.meshes.keys) == [.ground, .roads, .water, .green, .buildings, .landmarks])
    let tree = try #require(tile.trees.first)
    #expect(tree.position == [30, 0, -30])
    #expect(tree.height == 15)
    #expect(manifest.treeShapes[tree.shape] == "palm")
    let buildings = try #require(tile.meshes[.buildings])
    #expect(buildings.wall?[2] == [2, 20])
    #expect(buildings.build?[0] == [0, 1, 3, 20])
    #expect(buildings.colors[0] == SIMD4<Float>(173, 154, 124, 255) / 255)
    #expect(buildings.normals.allSatisfy { abs(simd_length($0) - 1) < 0.0001 })
    #expect(TilePlan.immersive(manifest).entries == manifest.tiles)
}

@Test func rejectsBrokenInputs() throws {
    #expect(throws: GLBError.self) { try JSONDecoder().decode(Manifest.self, from: Data(#"{"version":1}"#.utf8)) }
    var data = try Data(contentsOf: fixture.appending(path: "street/17_20964_50650.glb"))
    #expect(throws: GLBError.self) { try Tile(data: data.dropLast()) }
    let glb = try GLB(data)
    let primitive = try #require(glb.document.meshes.last?.primitives.first)
    let attribute = try #require(primitive.attributes["_BUILDING"])
    let offset = try #require(glb.document.bufferViews[glb.document.accessors[attribute].bufferView].byteOffset)
    let start = data.count - glb.document.buffers[0].byteLength + offset
    data[start] = 255
    #expect(throws: GLBError.self) { try Tile(data: data) }
    let manifest = try Manifest.load(from: fixture.appending(path: "manifest.json"))
    #expect(throws: GLBError.self) { try manifest.decode(data, for: manifest.tiles[0]) }
}
