import Dispatch
import Foundation
import JavaScriptCore
import simd

struct EngineSample: Sendable {
    let movers: [Mover]
    let obstacle: Obstacle?
}

/// JS objects, including temporary typed-array pointers, never cross this actor.
/// Movers and static probes share one parsed world on the same serial queue.
actor Headless {
    private nonisolated let queue = DispatchSerialQueue(label: "dev.opencities.vision.engine")
    nonisolated var unownedExecutor: UnownedSerialExecutor { queue.asUnownedSerialExecutor() }

    private var context: JSContext?
    private var staticQueries = false
    private var spawns: [UInt32: Spawn] = [:]
    private var bodies: [UInt32: Mover] = [:]
    private var time = 0.0

    func start(_ bake: Bake) async throws {
        try Task.checkCancellation()
        guard let url = Bundle.main.url(forResource: "headless", withExtension: "js") else {
            throw GLBError("Missing bundled engine")
        }
        CityTrace.mark("engine inputs begin")
        let assets = try await bake.engineAssets(retaining: [
            "place", "scene", "edits", "style", "rails", "piers", "lifts", "boats",
        ])
        CityTrace.mark("engine inputs verified")
        try Task.checkCancellation()
        guard context == nil else { throw GLBError("Engine already started") }
        CityTrace.mark("movers-static context begin")
        do {
            try autoreleasepool {
                try launch(url, assets: assets, place: bake.manifest.place)
            }
            CityTrace.mark("movers-static context ready")
            try Task.checkCancellation()
        } catch {
            dispose()
            throw error
        }
        // Request collection before the first 20 Hz step. JSCore decides
        // when it actually releases unused memory.
        if let ref = context?.jsGlobalContextRef { JSGarbageCollect(ref) }
        CityTrace.mark("engine collection requested")
    }

    private final class StartupAssets {
        var files: [String: String] = [:]
    }

    private func launch(_ url: URL, assets: [String: String], place: String) throws {
        guard let js = JSContext() else { throw GLBError("JavaScriptCore unavailable") }
        context = js
        let now: @convention(block) () -> Double = { ProcessInfo.processInfo.systemUptime * 1000 }
        // The JS wrapper may survive until a later collection. Release its
        // text immediately when the synchronous startup callback is retired.
        let inputs = StartupAssets()
        inputs.files = assets
        let asset: @convention(block) (String) -> String? = { inputs.files[$0] }
        defer {
            inputs.files.removeAll()
            js.evaluateScript("delete globalThis.asset; delete globalThis.first; delete globalThis.args")
        }
        js.setObject(now, forKeyedSubscript: "now" as NSString)
        js.setObject(asset, forKeyedSubscript: "asset" as NSString)
        js.setObject([place, "movers-static"], forKeyedSubscript: "args" as NSString)
        js.evaluateScript("globalThis.performance = { now }")
        js.evaluateScript(try String(contentsOf: url, encoding: .utf8))
        CityTrace.mark("movers-static script evaluated")
        js.evaluateScript("""
        OpenCities.start(...args).then(f => globalThis.first = f, e => globalThis.failure = String(e))
        """)
        guard let first = js.objectForKeyedSubscript("first"), first.isObject else {
            throw GLBError(js.exception?.toString() ?? js.objectForKeyedSubscript("failure")?.toString() ?? "Engine startup failed")
        }
        staticQueries = first.forProperty("mode")?.toString() == "movers-static"
        if !staticQueries {
            let reason = first.forProperty("omitted")?.forProperty("collision")?.toString()
            NSLog("OpenCities static collision unavailable: %@", reason ?? "Unsupported engine")
        }
        try apply(first)
    }

    func step(feet: SIMD3<Float>, velocity: SIMD3<Float>, costs: [String: Int]) throws -> EngineSample {
        try autoreleasepool {
            let point = ["x": feet.x, "y": feet.y, "z": feet.z]
            let engine = context?.objectForKeyedSubscript("OpenCities")
            try apply(engine?.invokeMethod("step", withArguments: [0.05, point]))
            let obstacle = try probe(feet, velocity: velocity, point: point)
            return EngineSample(movers: Mover.nearest(bodies.values, to: feet, costs: costs), obstacle: obstacle)
        }
    }

    private func apply(_ frame: JSValue?) throws {
        guard let frame, frame.forProperty("version")?.toInt32() == 1, frame.forProperty("ready")?.toBool() == true,
              frame.forProperty("previous")?.toDouble() == time, let next = frame.forProperty("time")?.toDouble(),
              next >= time, let removed = frame.forProperty("despawn")?.toArray() as? [NSNumber],
              let added = frame.forProperty("spawn")?.toArray(), let poses = frame.forProperty("poses"),
              let ctx = poses.context?.jsGlobalContextRef, let array = JSValueToObject(ctx, poses.jsValueRef, nil)
        else { throw GLBError("Out-of-order or invalid engine frame") }
        time = next
        for number in removed {
            let id = number.uint32Value
            guard spawns.removeValue(forKey: id) != nil else { throw GLBError("Unknown despawn") }
            bodies.removeValue(forKey: id)
        }
        if !added.isEmpty {
            let data = try JSONSerialization.data(withJSONObject: added)
            for spawn in try JSONDecoder().decode([Spawn].self, from: data) {
                guard spawns[spawn.id] == nil else { throw GLBError("Duplicate mover") }
                spawns[spawn.id] = spawn
            }
        }
        let count = JSObjectGetTypedArrayByteLength(ctx, array, nil)
        if count == 0 { return }
        let offset = JSObjectGetTypedArrayByteOffset(ctx, array, nil)
        guard let buffer = JSObjectGetTypedArrayBuffer(ctx, array, nil),
              offset + count <= JSObjectGetArrayBufferByteLength(ctx, buffer, nil),
              let base = JSObjectGetArrayBufferBytesPtr(ctx, buffer, nil) else { throw GLBError("Missing engine poses") }
        // The pointer expires at the next JSCore call. Consume synchronously.
        try withExtendedLifetime(poses) {
            try Pose.decode(UnsafeRawBufferPointer(start: base.advanced(by: offset), count: count)) { pose in
                guard let spawn = spawns[pose.id] else { throw GLBError("Unknown mover") }
                bodies[pose.id] = Mover(spawn: spawn, previous: bodies[pose.id]?.pose, pose: pose)
            }
        }
    }

    private func probe(_ feet: SIMD3<Float>, velocity: SIMD3<Float>, point: [String: Float]) throws -> Obstacle? {
        let horizontal = SIMD2(velocity.x, velocity.z)
        let speed = simd_length(horizontal)
        guard staticQueries, speed > 0.05, let engine = context?.objectForKeyedSubscript("OpenCities") else { return nil }
        let direction = horizontal / speed
        let origin = SIMD2(feet.x, feet.z)
        let length = max(0.25, speed * 0.12)
        let end = origin + direction * length
        let target = ["x": end.x, "y": feet.y, "z": end.y]
        guard let hit = engine.invokeMethod("sweep", withArguments: [point, target, 0.35, 1.75]),
              hit.isObject else { throw GLBError("Engine sweep failed") }
        guard hit.forProperty("hit")?.toBool() == true else { return nil }
        guard let x = hit.forProperty("x")?.toDouble(), let z = hit.forProperty("z")?.toDouble() else { return nil }
        let pushed = SIMD2(Float(x), Float(z))
        let advance = simd_dot(pushed - origin, direction)
        let floor = engine.invokeMethod("landing", withArguments: [target])
        let heights = engine.invokeMethod("heights", withArguments: [end.x, end.y])
        guard let ground = heights?.forProperty("ground")?.toDouble(),
              let height = floor?.forProperty("height")?.toDouble() else { return nil }
        // Reject ordinary terrain corrections. A raised deck can also block
        // a low approach without causing a horizontal push.
        let raised = height > max(ground, Double(feet.y)) + 0.35
        guard advance < length - 0.001 || raised else { return nil }
        return Obstacle(origin: origin, direction: direction, elevation: feet.y,
                        distance: raised ? 0 : max(0, advance))
    }

    func dispose() {
        context?.evaluateScript("OpenCities.dispose()")
        context = nil
        staticQueries = false
        bodies.removeAll()
        spawns.removeAll()
        time = 0
    }
}
