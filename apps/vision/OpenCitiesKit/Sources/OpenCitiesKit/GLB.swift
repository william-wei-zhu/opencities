import Foundation

public struct GLBError: LocalizedError {
    public let message: String
    public init(_ message: String) { self.message = message }
    public var errorDescription: String? { message }
}

/// Only the little-endian quantized profile in docs/spatial.md.
struct GLB {
    let document: Document
    private let data: Data
    private let bin: Int

    init(_ input: Data) throws {
        let data = input.startIndex == 0 ? input : Data(input)
        func word(_ offset: Int) -> Int {
            data.withUnsafeBytes { Int($0.loadUnaligned(fromByteOffset: offset, as: UInt32.self)) }
        }
        guard data.count >= 28, word(0) == 0x4654_6C67, word(4) == 2, word(8) == data.count,
              word(16) == 0x4E4F_534A, word(12).isMultiple(of: 4) else { throw GLBError("Invalid GLB header") }
        let bin = 28 + word(12)
        guard bin <= data.count, word(bin - 4) == 0x004E_4942, word(bin - 8) == data.count - bin
        else { throw GLBError("Invalid BIN chunk") }
        document = try JSONDecoder().decode(Document.self, from: data[20 ..< bin - 8])
        guard document.asset.version == "2.0", document.buffers.count == 1,
              document.buffers[0].byteLength == data.count - bin, document.buffers[0].uri == nil,
              document.extensionsUsed == ["KHR_mesh_quantization"],
              document.extensionsRequired == ["KHR_mesh_quantization"],
              Set(document.accessors.map(\.bufferView)).count == document.accessors.count
        else { throw GLBError("Unsupported glTF profile") }
        self.data = data
        self.bin = bin
    }

    private func view(_ index: Int) throws -> (Document.BufferView, Int) {
        guard document.bufferViews.indices.contains(index) else { throw GLBError("Missing buffer view") }
        let v = document.bufferViews[index], start = v.byteOffset ?? 0
        guard v.buffer == 0, start >= 0, start.isMultiple(of: 4),
              v.byteLength > 0, v.byteLength <= data.count - bin - start
        else { throw GLBError("Invalid buffer view \(index)") }
        return (v, bin + start)
    }

    func trees() throws -> [Tree] {
        guard let index = document.asset.extras?.trees else { return [] }
        let (v, base) = try view(index)
        guard v.byteLength.isMultiple(of: 16), v.target == nil, v.byteStride == nil,
              !document.accessors.contains(where: { $0.bufferView == index })
        else { throw GLBError("Invalid tree buffer") }
        return try data.withUnsafeBytes { bytes in
            try stride(from: base, to: base + v.byteLength, by: 16).map { try Tree(bytes, at: $0) }
        }
    }

    func indices(_ index: Int) throws -> [UInt32] {
        guard document.accessors.indices.contains(index) else { throw GLBError("Missing indices") }
        if document.accessors[index].componentType == 5123 {
            return try read(index, "SCALAR", 5123, stride: 2) { UInt32($0.loadUnaligned(fromByteOffset: $1, as: UInt16.self)) }
        }
        return try read(index, "SCALAR", 5125, stride: 4) { $0.loadUnaligned(fromByteOffset: $1, as: UInt32.self) }
    }

    func read<T>(_ index: Int?, _ type: String, _ component: Int, stride: Int, normalized: Bool = false,
                 _ decode: (UnsafeRawBufferPointer, Int) throws -> T) throws -> [T] {
        guard let index, document.accessors.indices.contains(index) else { throw GLBError("Missing accessor") }
        let a = document.accessors[index]
        guard a.type == type, a.componentType == component, a.sparse == nil, (a.normalized ?? false) == normalized,
              a.byteOffset ?? 0 == 0 else { throw GLBError("Invalid accessor \(index)") }
        let (v, base) = try view(a.bufferView)
        let width = component == 5126 || component == 5125 ? 4 : component == 5123 ? 2 : 1
        let packed = width * (type == "SCALAR" ? 1 : type == "VEC2" ? 2 : type == "VEC3" ? 3 : 4)
        guard (v.byteStride ?? packed) == stride, a.count > 0,
              v.byteLength.isMultiple(of: stride), v.byteLength / stride == a.count
        else { throw GLBError("Invalid buffer view \(a.bufferView)") }
        return try data.withUnsafeBytes { bytes in
            try (0 ..< a.count).map { try decode(bytes, base + $0 * stride) }
        }
    }
}

struct Document: Decodable {
    struct Asset: Decodable {
        struct Extras: Decodable { let trees: Int? }
        let version: String
        let extras: Extras?
    }
    struct Scene: Decodable { let nodes: [Int] }
    struct Node: Decodable {
        let name: String
        let mesh: Int
        let children: [Int]?
        let matrix, translation, rotation, scale: [Float]?
    }
    struct Mesh: Decodable {
        let name: String
        let primitives: [Primitive]
    }
    struct Primitive: Decodable {
        struct Extras: Decodable { let buildings: [String] }
        let attributes: [String: Int]
        let indices, material, mode: Int
        let extras: Extras?
    }
    struct Accessor: Decodable {
        struct Sparse: Decodable {}
        let bufferView, componentType, count: Int
        let byteOffset: Int?
        let type: String
        let normalized: Bool?
        let sparse: Sparse?
    }
    struct BufferView: Decodable {
        let buffer, byteLength: Int
        let byteOffset, byteStride, target: Int?
    }
    struct Buffer: Decodable { let byteLength: Int; let uri: String? }
    struct Material: Decodable { let name: String; let doubleSided: Bool }

    let asset: Asset
    let scene: Int
    let scenes: [Scene]
    let nodes: [Node]
    let meshes: [Mesh]
    let accessors: [Accessor]
    let bufferViews: [BufferView]
    let buffers: [Buffer]
    let materials: [Material]
    let extensionsRequired, extensionsUsed: [String]?
}
