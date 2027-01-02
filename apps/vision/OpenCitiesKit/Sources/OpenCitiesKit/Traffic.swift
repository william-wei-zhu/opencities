import Foundation
import RealityKit
import simd

private struct ProbedSurface: FlightSurface {
    let city: CitySurface
    let obstacle: Obstacle

    func ground(at point: SIMD2<Float>) -> Float? { city.ground(at: point) }
    func roof(at point: SIMD2<Float>) -> Float? { city.roof(at: point) }
    func blocks(from: SIMD3<Float>, to: SIMD3<Float>) -> Bool {
        obstacle.blocks(from, to) || city.blocks(from: from, to: to)
    }
}

/// One lifetime per active immersive space. No display callback enters JS or
/// queues work. Only the latest player state is sampled at the next tick.
@MainActor
public final class Traffic {
    private let root = Entity()
    private var models: [UInt32: ModelEntity] = [:]
    private var sample: EngineSample?
    private var received: TimeInterval = 0
    private var stopped = false
    private var feet = SIMD3<Float>.zero
    private var velocity = SIMD3<Float>.zero
    public private(set) var triangles = 0
    public var count: Int { root.isEnabled ? models.count : 0 }

    public init() {}

    public func stop() {
        stopped = true
        root.isEnabled = false
        root.removeFromParent()
        for model in models.values { model.removeFromParent() }
        models.removeAll()
        triangles = 0
        sample = nil
    }

    private func checkActive() throws {
        try Task.checkCancellation()
        if stopped { throw CancellationError() }
    }

    public func run(bake: Bake, materials: CityMaterials, in city: Entity,
                    beforeInstall: @MainActor () async throws -> Void) async {
        let engine = Headless()
        do {
            let store = TileStore(bake: bake)
            var meshes: [String: MeshResource] = [:]
            var costs: [String: Int] = [:]
            CityTrace.mark("mover prototypes begin")
            for (key, record) in bake.manifest.prototypes.sorted(by: { $0.key < $1.key })
                where ["car", "lift", "train", "boat"].contains(String(key.prefix { $0 != ":" })) {
                try checkActive()
                do {
                    let (vertices, indices) = try await store.prototype(key)
                    try await beforeInstall()
                    try checkActive()
                    meshes[key] = try await MeshResource(from: vertices.lowLevelMesh(indices: indices))
                    costs[key] = record.triangles
                } catch {
                    try checkActive()
                    NSLog("OpenCities skipping %@: %@", key, error.localizedDescription)
                }
            }
            CityTrace.mark("mover prototypes ready")
            try checkActive()
            try await engine.start(bake)
            try checkActive()
            CityTrace.mark("engine start returned")
            city.addChild(root)
            var deadline = ContinuousClock.now
            #if targetEnvironment(simulator)
            var stepTimes: [Double] = []
            let logTraffic = ProcessInfo.processInfo.arguments.contains("--train")
                || ProcessInfo.processInfo.arguments.contains("--cars")
            #endif
            while !Task.isCancelled && !stopped {
                let start = ProcessInfo.processInfo.systemUptime
                let next = try await engine.step(feet: feet, velocity: velocity, costs: costs)
                try checkActive()
                let now = ProcessInfo.processInfo.systemUptime
                #if targetEnvironment(simulator)
                stepTimes.append((now - start) * 1000)
                if stepTimes.count == 20 {
                    if logTraffic {
                        for kind in ["car:", "train:"] {
                            if let body = next.movers.first(where: { $0.spawn.key.hasPrefix(kind) }) {
                                NSLog("OpenCities selected \(body.spawn.key) #\(body.pose.id) at \(body.pose.position)")
                            }
                        }
                    }
                    stepTimes.sort()
                    NSLog("OpenCities engine round trip median/p95/max %.2f/%.2f/%.2f ms",
                          (stepTimes[9] + stepTimes[10]) / 2, stepTimes[18], stepTimes[19])
                    stepTimes.removeAll(keepingCapacity: true)
                }
                #endif
                if now - start < 0.10 {
                    let first = sample == nil
                    received = now
                    sample = next
                    let ids = Set(next.movers.map(\.spawn.id))
                    for id in models.keys where !ids.contains(id) { models.removeValue(forKey: id)?.removeFromParent() }
                    var total = 0
                    for mover in next.movers {
                        let id = mover.spawn.id, key = mover.spawn.key
                        guard let mesh = meshes[key], let cost = costs[key] else { continue }
                        total += cost
                        if models[id] == nil {
                            let model = ModelEntity(mesh: mesh, materials: [materials.material(.green)])
                            model.name = key
                            model.transform = Self.transform(mover.previous ?? mover.pose)
                            models[id] = model
                            root.addChild(model)
                        }
                    }
                    triangles = total
                    root.isEnabled = true
                    if first { CityTrace.mark("first movers installed") }
                }
                // Don't queue catch-up steps if the device misses its deadline.
                deadline += .milliseconds(50)
                if deadline < .now { deadline = .now + .milliseconds(50) }
                try await Task.sleep(until: deadline, clock: .continuous)
            }
        } catch {
            if !Task.isCancelled && !stopped { NSLog("OpenCities continuing without traffic: %@", error.localizedDescription) }
        }
        stop()
        await engine.dispose()
    }

    private static func transform(_ pose: Pose) -> Transform {
        Transform(scale: pose.scale, rotation: pose.rotation, translation: pose.position)
    }

    public func update(_ flight: Flight, over city: CitySurface) -> any FlightSurface {
        feet = flight.position
        velocity = flight.velocity
        let age = ProcessInfo.processInfo.systemUptime - received
        guard let sample, age < 0.15 else {
            if root.isEnabled { root.isEnabled = false; triangles = 0 }
            return city
        }
        let fraction = Float(age / 0.05)
        for mover in sample.movers where mover.previous != nil {
            let pose = mover.pose.interpolated(from: mover.previous, fraction: fraction)
            models[pose.id]?.transform = Self.transform(pose)
        }
        if age < 0.10, let obstacle = sample.obstacle {
            return ProbedSurface(city: city, obstacle: obstacle)
        }
        return city
    }
}
