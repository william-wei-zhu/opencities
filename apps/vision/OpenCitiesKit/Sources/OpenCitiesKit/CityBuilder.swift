#if canImport(RealityKit)
import Foundation
import Metal
import RealityKit

/// A table tile keeps its vertex buffer and collider. Change only the draw
/// indices when an entire building enters or leaves the volume.
@MainActor
public final class TableBuildings {
    struct Run: Sendable {
        let id: Int
        var indices: Range<Int>

        static func group(_ mesh: MeshData) -> [Run] {
            guard let ids = mesh.buildings else { return [] }
            var runs: [Run] = []
            for i in Swift.stride(from: 0, to: mesh.indices.count, by: 3) {
                let id = Int(ids[Int(mesh.indices[i])])
                if let last = runs.last, last.id == id {
                    runs[runs.count - 1].indices = last.indices.lowerBound ..< i + 3
                } else {
                    runs.append(Run(id: id, indices: i ..< i + 3))
                }
            }
            return runs
        }
    }

    private let index: BuildingIndex
    private var cut: TableCut?
    private var shown: [Bool] = []
    fileprivate var batches: [(ModelEntity, LowLevelMesh, [UInt32], [Run], BoundingBox)] = []

    public init(index: BuildingIndex) { self.index = index }

    public func shows(_ id: String) -> Bool {
        shown.indices.contains { shown[$0] && index.ids[$0] == id }
    }

    public func update(_ next: TableCut) {
        guard cut != next else { return }
        cut = next
        let mask = index.visibleBuildings(in: next)
        guard shown != mask else { return }
        shown = mask
        for (model, mesh, indices, runs, bounds) in batches {
            var count = 0
            mesh.withUnsafeMutableIndices { buffer in
                let dst = buffer.bindMemory(to: UInt32.self)
                indices.withUnsafeBufferPointer { src in
                    for run in runs where mask[run.id] {
                        dst.baseAddress!.advanced(by: count).update(from: src.baseAddress!.advanced(by: run.indices.lowerBound),
                                                                   count: run.indices.count)
                        count += run.indices.count
                    }
                }
            }
            model.isEnabled = count > 0
            if count > 0 {
                mesh.parts.replaceAll([.init(indexCount: count, topology: .triangle, bounds: bounds)])
            }
        }
    }
}

/// Turns decoded tiles into entities: one `LowLevelMesh` per material kind and nearby batch.
/// Everything is in city coordinates, so move and scale the returned entity as a whole.
@MainActor
public enum CityBuilder {
    public static let highlightName = "highlight"

    public static func entity(for tiles: [Tile], materials: CityMaterials,
                              collision: Bool = true,
                              table: TableBuildings? = nil,
                              beforeInstall: @escaping @MainActor @Sendable () async throws -> Void = {}) async throws -> Entity {
        let city = Entity()
        city.name = "city"
        var shapes: [ShapeResource] = []
        // Keep batches small enough for culling. The four large backdrop tiles
        // stay separate, while adjacent street pieces share an upload and draw.
        var jobs: [(MaterialKind, [MeshData])] = []
        var batch: [Tile] = []
        var count = 0
        func flush() {
            for kind in MaterialKind.allCases {
                let meshes = batch.compactMap { $0.meshes[kind] }
                if !meshes.isEmpty { jobs.append((kind, meshes)) }
            }
            batch.removeAll(keepingCapacity: true)
            count = 0
        }
        for tile in tiles {
            let size = tile.meshes.values.reduce(0) { $0 + $1.positions.count }
            if batch.count == 10 || count + size > 90_000 { flush() }
            batch.append(tile)
            count += size
        }
        flush()
        // Bound the number of interleaved buffers waiting for a frame. Child tasks
        // inherit cancellation when a gesture makes this set obsolete.
        let photo = materials.photo
        let filterBuildings = table != nil && tiles.count == 1
        // Don't wait for each asynchronous GPU resource to finish before
        // submitting the next material. Copies still use the shared frame budget.
        let install: @MainActor @Sendable (Prepared) async throws -> Void = { part in
            try await beforeInstall()
            try Task.checkCancellation()
            let entity = try await part.model(materials, table: table)
            try Task.checkCancellation()
            city.addChild(entity)
        }
        try await withThrowingTaskGroup(of: [ShapeResource].self) { group in
            var next = 0
            for installed in jobs.indices {
                try Task.checkCancellation()
                while next < min(installed + 8, jobs.count) {
                    let (kind, meshes) = jobs[next]
                    group.addTask {
                        let part = try await Prepared(kind, meshes, photo: kind == .ground ? photo :
                                                      kind == .water ? CityMaterials.waterUV : nil, collision: collision,
                                                      filterBuildings: filterBuildings)
                        try await install(part)
                        return part.shapes
                    }
                    next += 1
                }
                guard let ready = try await group.next() else { throw CancellationError() }
                shapes += ready
            }
        }
        if !shapes.isEmpty {
            // One collider for the whole city, so that a tap lands on the real surface.
            city.components.set(CollisionComponent(shapes: shapes, isStatic: true))
            city.components.set(InputTargetComponent())
        }
        return city
    }

    private struct Prepared: Sendable {
        let kind: MaterialKind
        let vertices: Vertices
        let indices: [UInt32]
        var shapes: [ShapeResource] = []
        let runs: [TableBuildings.Run]

        init(_ kind: MaterialKind, _ meshes: [MeshData], photo: Manifest.Photo?, collision: Bool,
             filterBuildings: Bool) async throws {
            try Task.checkCancellation()
            self.kind = kind
            runs = filterBuildings ? TableBuildings.Run.group(meshes[0]) : []
            vertices = Vertices(meshes, photo: photo, grain: GroundGrain(kind))
            if meshes.count == 1 {
                indices = meshes[0].indices
            } else {
                var merged: [UInt32] = []
                var offset: UInt32 = 0
                for mesh in meshes {
                    for index in mesh.indices { merged.append(index + offset) }
                    offset += UInt32(mesh.positions.count)
                }
                indices = merged
            }
            if collision && (meshes[0].buildings != nil || kind == .ground || kind == .water || kind == .bridges) {
                for chunk in collisionChunks(of: meshes) {
                    try Task.checkCancellation()
                    shapes.append(try await ShapeResource.generateStaticMesh(positions: chunk.positions, faceIndices: chunk.indices))
                }
            }
        }

        @MainActor func model(_ materials: CityMaterials, table: TableBuildings?) async throws -> ModelEntity {
            let mesh = try vertices.lowLevelMesh(indices: indices)
            let resource = try await MeshResource(from: mesh)
            let model = ModelEntity(mesh: resource, materials: [materials.material(kind, tile: true)])
            if let table, !runs.isEmpty {
                model.isEnabled = false
                table.batches.append((model, mesh, indices, runs, BoundingBox(min: vertices.low, max: vertices.high)))
            }
            model.name = kind.rawValue
            return model
        }
    }

    /// Replaces the highlight with a tinted copy of one building, pushed `offset` city meters outward.
    public static func highlight(_ triangles: [Triangle], on city: Entity, offset: Float) async {
        guard !Task.isCancelled else { return }
        city.children.first { $0.name == highlightName }?.removeFromParent()
        guard !triangles.isEmpty else { return }
        let (positions, normals, indices) = await Task.detached { highlightGeometry(triangles, offset: offset) }.value
        guard !positions.isEmpty, !Task.isCancelled else { return }
        var descriptor = MeshDescriptor(name: highlightName)
        descriptor.positions = .init(positions)
        descriptor.normals = .init(normals)
        descriptor.primitives = .triangles(indices)
        guard let mesh = try? await MeshResource(from: [descriptor]), !Task.isCancelled else { return }
        let entity = ModelEntity(mesh: mesh, materials: [CityMaterials.highlight])
        entity.name = highlightName
        city.addChild(entity)
    }

    private nonisolated static func highlightGeometry(_ triangles: [Triangle], offset: Float)
        -> ([SIMD3<Float>], [SIMD3<Float>], [UInt32]) {
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        for t in triangles {
            let normal = simd_normalize(simd_cross(t.b - t.a, t.c - t.a))
            guard normal.x.isFinite else { continue }
            positions += [t.a, t.b, t.c].map { $0 + normal * offset }
            normals += [normal, normal, normal]
        }
        return (positions, normals, Array(0 ..< UInt32(positions.count)))
    }
}

/// Interleaved vertex data: position, normal, linear color and optional texture coordinates.
struct Vertices: Sendable {
    var floats: [Float] = []
    var count: Int
    var hasUV: Bool
    var facade: Bool
    let grain: GroundGrain?
    var low = SIMD3<Float>(repeating: .infinity)
    var high = SIMD3<Float>(repeating: -.infinity)

    var stride: Int { (facade ? 14 : hasUV ? 12 : 10) * MemoryLayout<Float>.stride }

    init(_ meshes: [MeshData], photo: Manifest.Photo?, grain: GroundGrain? = nil) {
        self.grain = grain
        count = meshes.reduce(0) { $0 + $1.positions.count }
        facade = meshes[0].wall != nil
        hasUV = facade || photo != nil
        floats.reserveCapacity(count * stride / MemoryLayout<Float>.stride)
        for mesh in meshes { append(mesh, photo: photo) }
    }

    private mutating func append(_ mesh: MeshData, photo: Manifest.Photo?) {
        var previous: (build: SIMD4<Float>, roof: Bool, color: SIMD4<Float>, finish: WallFinish)?
        for i in mesh.positions.indices {
            let p = mesh.positions[i], n = mesh.normals[i]
            floats.append(p.x)
            floats.append(p.y)
            floats.append(p.z)
            floats.append(n.x)
            floats.append(n.y)
            floats.append(n.z)
            let c = mesh.colors[i]
            if let wall = mesh.wall?[i], let build = mesh.build?[i] {
                let roof = wall.y < 0
                let finish: WallFinish
                if let previous, previous.build == build, previous.roof == roof, previous.color == c {
                    finish = previous.finish
                } else {
                    finish = WallFinish(build: build, roof: roof, color: c)
                    previous = (build, roof, c, finish)
                }
                let bay = finish.coordinates(wall), grain = finish.surface(at: p, normal: n)
                floats.append(colorWord(c))
                floats.append(bay.x)
                floats.append(bay.y)
                floats.append(halfPair(finish.rows.count, Float(finish.facade.rawValue)))
                floats.append(grain.x)
                floats.append(grain.y)
                floats.append(halfPair(Float(finish.grain.rawValue), wall.y / 4.6))
                floats.append(colorWord(SIMD4(finish.tint, finish.roughness)))
            } else if let grain {
                let uv = grain.uv(p)
                floats.append(colorWord(c))
                floats.append(uv.x)
                floats.append(uv.y)
                floats.append(colorWord(grain.weights(up: n.y)))
            } else {
                floats.append(c.x)
                floats.append(c.y)
                floats.append(c.z)
                floats.append(c.w)
            }
            if let photo {
                let uv = photo.uv([p.x, p.z])
                floats.append(uv.x)
                floats.append(1 - uv.y)
            }
            low = simd_min(low, p)
            high = simd_max(high, p)
        }
    }

    @MainActor
    func lowLevelMesh(indices: [UInt32]) throws -> LowLevelMesh {
        var attributes: [LowLevelMesh.Attribute] = [
            .init(semantic: .position, format: .float3, offset: 0),
            .init(semantic: .normal, format: .float3, offset: 12),
        ]
        if facade {
            // Keep the planner's 56-byte stride. Only the two repeating UVs
            // need full precision across long walls and city-scale positions.
            attributes.append(contentsOf: [
                .init(semantic: .color, format: .uchar4Normalized, offset: 24),
                .init(semantic: .uv0, format: .float2, offset: 28),
                .init(semantic: .uv1, format: .half2, offset: 36),
                .init(semantic: .uv2, format: .float2, offset: 40),
                .init(semantic: .uv3, format: .half2, offset: 48),
                .init(semantic: .uv4, format: .uchar2Normalized, offset: 52),
                .init(semantic: .uv5, format: .uchar2Normalized, offset: 54),
            ])
        } else {
            if grain != nil {
                // The bake's RGBA8 leaves exactly twelve bytes for grain in
                // the old float4 color slot. UV0 still belongs to the photo.
                attributes.append(contentsOf: [
                    .init(semantic: .color, format: .uchar4Normalized, offset: 24),
                    .init(semantic: .uv1, format: .float2, offset: 28),
                    .init(semantic: .uv2, format: .uchar2Normalized, offset: 36),
                    .init(semantic: .uv3, format: .uchar2Normalized, offset: 38),
                ])
            } else {
                attributes.append(.init(semantic: .color, format: .float4, offset: 24))
            }
            if hasUV { attributes.append(.init(semantic: .uv0, format: .float2, offset: 40)) }
        }
        let mesh = try LowLevelMesh(descriptor: .init(
            vertexCapacity: count, vertexAttributes: attributes,
            vertexLayouts: [.init(bufferIndex: 0, bufferStride: stride)],
            indexCapacity: indices.count, indexType: .uint32))
        mesh.withUnsafeMutableBytes(bufferIndex: 0) { buffer in
            floats.withUnsafeBytes { buffer.copyMemory(from: $0) }
        }
        mesh.withUnsafeMutableIndices { buffer in
            indices.withUnsafeBytes { buffer.copyMemory(from: $0) }
        }
        mesh.parts.replaceAll([.init(indexCount: indices.count, topology: .triangle,
                                     bounds: BoundingBox(min: low, max: high))])
        return mesh
    }
}
#endif
