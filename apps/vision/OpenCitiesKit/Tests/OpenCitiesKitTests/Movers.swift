import Foundation
import simd
import Testing
@testable import OpenCitiesKit

@Test func readsUnalignedEnginePosesAndPreservesSize() throws {
    let columns: [Float] = [0, 0, -2, 0, 3, 0, 4, 0, 0, -3, 2, 37]
    let words = [UInt32(0x12345678)] + columns.map(\.bitPattern)
    var bytes = Data([0])
    for word in words { withUnsafeBytes(of: word.littleEndian) { bytes.append(contentsOf: $0) } }
    var poses: [Pose] = []
    try bytes.withUnsafeBytes { raw in
        try Pose.decode(UnsafeRawBufferPointer(rebasing: raw.dropFirst())) { poses.append($0) }
    }
    let pose = try #require(poses.first)
    #expect(pose.id == 0x12345678)
    #expect(pose.scale == [2, 3, 4])
    #expect(pose.position == [-3, 2, 37])
    #expect(simd_distance(pose.rotation.act([0, 0, 1]), [1, 0, 0]) < 0.0001)
    #expect(throws: GLBError.self) {
        try bytes.withUnsafeBytes { raw in try Pose.decode(raw) { _ in } }
    }
}
