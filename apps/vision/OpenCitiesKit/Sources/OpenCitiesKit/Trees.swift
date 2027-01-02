import Foundation
import RealityKit
import simd

/// A tile doesn't say which species are in it until its instance buffer is decoded.
/// Assign the remaining budget across all visible tiles, nearest trees first.
struct TreePlan: Sendable {
    var groups: [String: [simd_float4x4]] = [:]
    var triangles = 0
    var bytes = 0
    var missing = Set<String>()

    init(_ trees: [[Tree]], manifest: Manifest, plan: TilePlan) throws {
        let maxGroups = plan.entityBudget - plan.keys.count * MaterialKind.allCases.count
        let candidates = trees.joined().map { tree in
            let p = tree.position
            let distance = plan.viewer.map { simd_distance_squared($0, p) }
                ?? simd_distance_squared(plan.focus, SIMD2(p.x, p.z))
            return (tree, distance)
        }.sorted { $0.1 < $1.1 }
        for (tree, distance) in candidates {
            try Task.checkCancellation()
            guard manifest.treeShapes.indices.contains(tree.shape) else { throw GLBError("Invalid tree shape index") }
            let level = plan.viewer != nil && distance < 100 * 100 ? "high" : "low"
            let name = "tree:\(manifest.treeShapes[tree.shape]):\(level)"
            guard let record = manifest.prototypes[name] else {
                missing.insert(name)
                continue
            }
            let first = groups[name] == nil
            let meshBytes = record.bytes + record.vertices * 56 + record.triangles * 12
            let cost = MemoryLayout<simd_float4x4>.stride + (first ? meshBytes : 0)
            guard !first || groups.count < maxGroups,
                  triangles + record.triangles <= TilePlan.treeBudget,
                  plan.meshTriangles + triangles + record.triangles <= plan.staticBudget,
                  plan.geometryBytes + bytes + cost <= plan.byteBudget else { continue }
            var transform = matrix_identity_float4x4
            transform.columns.0.x = tree.height
            transform.columns.1.y = tree.height
            transform.columns.2.z = tree.height
            transform.columns.3 = SIMD4(tree.position, 1)
            groups[name, default: []].append(transform)
            triangles += record.triangles
            bytes += cost
        }
    }
}

extension TileStore {
    func select(_ trees: [[Tree]], plan: TilePlan) throws -> TreePlan {
        try TreePlan(trees, manifest: manifest, plan: plan)
    }

    func prototype(_ name: String) async throws -> (Vertices, [UInt32]) {
        guard let record = manifest.prototypes[name] else { throw GLBError("Missing \(name)") }
        let mesh = try await read(record) { try record.decode($0, named: name) }
        return (Vertices([mesh], photo: nil), mesh.indices)
    }
}

/// Reuse the active species' mesh resources across changes of viewpoint.
@MainActor
public final class TreeLibrary {
    private var meshes: [String: MeshResource] = [:]
    private var warned = Set<String>()

    public init() {}

    public func stage(_ trees: [[Tree]], plan: TilePlan, store: TileStore, materials: CityMaterials,
                      beforeInstall: @MainActor () async throws -> Void) async throws -> (entity: Entity, triangles: Int) {
        let selection = try await store.select(trees, plan: plan)
        for name in selection.missing where warned.insert(name).inserted {
            NSLog("OpenCities: missing %@; skipping its instances", name)
        }
        let forest = Entity()
        var retained: [String: MeshResource] = [:]
        var triangles = 0
        for (name, transforms) in selection.groups {
            try Task.checkCancellation()
            let mesh: MeshResource
            if let cached = meshes[name] {
                mesh = cached
            } else {
                do {
                    let (vertices, indices) = try await store.prototype(name)
                    mesh = try await MeshResource(from: vertices.lowLevelMesh(indices: indices))
                } catch {
                    try Task.checkCancellation()
                    NSLog("OpenCities: skipping %@: %@", name, error.localizedDescription)
                    continue
                }
            }
            try await beforeInstall()
            try Task.checkCancellation()
            let model = ModelEntity(mesh: mesh, materials: [materials.material(.green)])
            model.name = name
            let instances = try LowLevelInstanceData(instanceCount: transforms.count)
            instances.withMutableTransforms { _ = $0.initialize(from: transforms) }
            model.components.set(try MeshInstancesComponent(mesh: mesh, instances: instances))
            forest.addChild(model)
            retained[name] = mesh
            if let record = store.manifest.prototypes[name] { triangles += transforms.count * record.triangles }
        }
        meshes = retained
        return (forest, triangles)
    }
}
