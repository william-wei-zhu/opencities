/// `ShapeResource.generateStaticMesh` takes 16-bit indices, so a large mesh is cut into pieces.
func collisionChunks(of meshes: [MeshData], limit: Int = 65_535) -> [(positions: [SIMD3<Float>], indices: [UInt16])] {
    var chunks: [(positions: [SIMD3<Float>], indices: [UInt16])] = []
    var positions: [SIMD3<Float>] = []
    var indices: [UInt16] = []
    for mesh in meshes {
        var local: [UInt32: UInt16] = [:]
        for start in stride(from: 0, to: mesh.indices.count, by: 3) {
            if positions.count + 3 > limit {
                chunks.append((positions, indices))
                positions = []
                indices = []
                local = [:]
            }
            for index in mesh.indices[start ..< start + 3] {
                if let known = local[index] {
                    indices.append(known)
                } else {
                    local[index] = UInt16(positions.count)
                    indices.append(UInt16(positions.count))
                    positions.append(mesh.positions[Int(index)])
                }
            }
        }
    }
    if !indices.isEmpty { chunks.append((positions, indices)) }
    return chunks
}
