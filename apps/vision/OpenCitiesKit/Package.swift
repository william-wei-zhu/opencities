// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "OpenCitiesKit",
    // MeshInstancesComponent. macOS is here so `swift test` runs on the host.
    platforms: [.visionOS("26.0"), .macOS("26.0")],
    products: [.library(name: "OpenCitiesKit", targets: ["OpenCitiesKit"])],
    targets: [
        .target(name: "OpenCitiesKit", resources: [.copy("WallGrain.png"), .copy("GroundGrain.png")]),
        .testTarget(name: "OpenCitiesKitTests", dependencies: ["OpenCitiesKit"]),
    ]
)
