import Foundation
import simd

public enum MaterialKind: String, CaseIterable, Sendable {
    case ground, water, green, sand, piers, roads, bridges, buildings, landmarks
}

public struct Tree: Sendable {
    public let position: SIMD3<Float>
    public let height: Float
    public let shape: Int

    init(_ bytes: UnsafeRawBufferPointer, at i: Int) throws {
        position = try SIMD3(bytes.float(i), bytes.float(i + 4), bytes.float(i + 8))
        height = Float(bytes.short(i + 12)) / 10
        shape = Int(bytes.short(i + 14))
        guard height > 0 else { throw GLBError("Invalid tree instance") }
    }
}

public struct MeshData: Sendable {
    public let positions, normals: [SIMD3<Float>]
    public let colors: [SIMD4<Float>]
    public var indices: [UInt32]
    public let buildings: [UInt32]?
    public let wall: [SIMD2<Float>]?
    public let build: [SIMD4<Float>]?

    init(_ p: Document.Primitive, node: Document.Node, glb: GLB, pickable: Bool, ids: inout [String]) throws {
        guard let t = node.translation, t.count == 3, let s = node.scale, s.count == 3,
              s[0] > 0, s[0] == s[1], s[1] == s[2] else { throw GLBError("Invalid quantization transform") }
        let translation = SIMD3(t[0], t[1], t[2])
        positions = try glb.read(p.attributes["POSITION"], "VEC3", 5123, stride: 8) {
            try $0.position($1, translation: translation, scale: s[0])
        }
        normals = try glb.read(p.attributes["NORMAL"], "VEC3", 5120, stride: 4, normalized: true) { try $0.normal($1) }
        colors = try glb.read(p.attributes["COLOR_0"], "VEC4", 5121, stride: 4, normalized: true) { $0.color($1) }
        indices = try glb.indices(p.indices)
        let count = positions.count
        guard normals.count == count, colors.count == count, indices.count.isMultiple(of: 3),
              indices.allSatisfy({ $0 < count }) else { throw GLBError("Invalid geometry") }
        guard pickable else {
            buildings = nil
            wall = nil
            build = nil
            return
        }
        guard let table = p.extras?.buildings else { throw GLBError("Missing primitive building table") }
        let base = ids.count
        let values: [UInt32] = try glb.read(p.attributes["_BUILDING"], "SCALAR", 5123, stride: 4) { bytes, offset in
            let index = Int(bytes.short(offset))
            guard index < table.count,
                  let global = UInt32(exactly: base + Int(index)) else { throw GLBError("Invalid building index") }
            return global
        }
        wall = try glb.read(p.attributes["_WALL"], "VEC2", 5126, stride: 8) { SIMD2(try $0.float($1), try $0.float($1 + 4)) }
        build = try glb.read(p.attributes["_BUILD"], "VEC4", 5126, stride: 16) {
            SIMD4(try $0.float($1), try $0.float($1 + 4), try $0.float($1 + 8), try $0.float($1 + 12))
        }
        guard values.count == count, wall?.count == count, build?.count == count
        else { throw GLBError("Wrong facade attribute length") }
        for i in stride(from: 0, to: indices.count, by: 3) {
            let id = values[Int(indices[i])]
            guard values[Int(indices[i + 1])] == id, values[Int(indices[i + 2])] == id
            else { throw GLBError("Mixed building IDs on one face") }
        }
        ids += table
        buildings = values
    }
}

extension UnsafeRawBufferPointer {
    func short(_ i: Int) -> UInt16 { loadUnaligned(fromByteOffset: i, as: UInt16.self) }

    func position(_ i: Int, translation: SIMD3<Float>, scale: Float) throws -> SIMD3<Float> {
        let raw = SIMD3(Float(short(i)), Float(short(i + 2)), Float(short(i + 4)))
        let p = translation + scale * raw
        guard simd_reduce_max(abs(p)) < 100_000 else { throw GLBError("Invalid world coordinate") }
        return p
    }

    func normal(_ i: Int) throws -> SIMD3<Float> {
        func signed(_ j: Int) -> Float { Swift.max(-1, Float(Int8(bitPattern: self[j])) / 127) }
        let n = SIMD3(signed(i), signed(i + 1), signed(i + 2))
        guard n != .zero else { throw GLBError("Zero normal") }
        return simd_normalize(n)
    }

    func color(_ i: Int) -> SIMD4<Float> {
        SIMD4(Float(self[i]), Float(self[i + 1]), Float(self[i + 2]), Float(self[i + 3])) / 255
    }

    func float(_ offset: Int) throws -> Float {
        let value = loadUnaligned(fromByteOffset: offset, as: Float.self)
        guard value.isFinite else { throw GLBError("Nonfinite attribute") }
        return value
    }
}

public struct Tile: Sendable {
    public internal(set) var meshes: [MaterialKind: MeshData] = [:]
    public private(set) var buildingIDs: [String] = []
    public internal(set) var trees: [Tree]

    public init(data: Data) throws {
        try self.init(data: data, prototype: nil)
    }

    init(data: Data, prototype: String?) throws {
        let glb = try GLB(data), d = glb.document
        trees = try glb.trees()
        guard d.scene == 0, d.scenes.count == 1, !d.meshes.isEmpty, d.nodes.count == d.meshes.count,
              Set(d.scenes[0].nodes) == Set(d.nodes.indices) else { throw GLBError("Invalid scene") }
        for node in d.nodes {
            guard d.meshes.indices.contains(node.mesh), node.children == nil, node.matrix == nil,
                  node.rotation == nil
            else { throw GLBError("Unexpected node") }
            let mesh = d.meshes[node.mesh]
            let material: MaterialKind? = prototype == nil ? MaterialKind(rawValue: mesh.name)
                : (mesh.name == prototype ? .green : nil)
            guard let kind = material, node.name == mesh.name, meshes[kind] == nil,
                  mesh.primitives.count == 1, let p = mesh.primitives.first, p.mode == 4,
                  d.materials.indices.contains(p.material), d.materials[p.material].name == mesh.name,
                  d.materials[p.material].doubleSided
            else { throw GLBError("Invalid mesh \(mesh.name)") }
            meshes[kind] = try MeshData(p, node: node, glb: glb, pickable: kind == .buildings || kind == .landmarks, ids: &buildingIDs)
        }
    }

    public func groundHeight(at point: SIMD2<Float>) -> Float? {
        guard let ground = meshes[.ground] else { return nil }
        let origin = SIMD3<Float>(point.x, 10_000, point.y)
        for i in stride(from: 0, to: ground.indices.count, by: 3) {
            let triangle = Triangle(ground.positions[Int(ground.indices[i])], ground.positions[Int(ground.indices[i + 1])],
                                    ground.positions[Int(ground.indices[i + 2])])
            if let t = triangle.intersect(origin: origin, direction: [0, -1, 0]) { return origin.y - t }
        }
        return nil
    }
}
