import Observation
import OpenCitiesKit
import RealityKit
import SwiftUI

enum SceneID {
    static let main = "main"
    static let tabletop = "tabletop"
    static let immersive = "immersive"
}

enum Immersion: String, CaseIterable, Identifiable {
    case mixed = "Mixed"
    case progressive = "Progressive"
    case full = "Full"

    var id: Self { self }

    var style: any ImmersionStyle {
        switch self {
        case .mixed: .mixed
        case .progressive: .progressive
        case .full: .full
        }
    }

    init(_ style: any ImmersionStyle) {
        switch style {
        case is ProgressiveImmersionStyle: self = .progressive
        case is FullImmersionStyle: self = .full
        default: self = .mixed
        }
    }
}

/// City and selection state shared by every scene.
@MainActor
@Observable
final class AppModel {
    private(set) var place: Bake?
    var loadError: String?
    var server = UserDefaults.standard.url(forKey: "server") {
        didSet {
            UserDefaults.standard.set(server, forKey: "server")
            place = nil
            selection = nil
            retry()
        }
    }
    /// The id of the building picked last, such as `w123456`.
    var selection: String?
    var table = TableTransform()
    var immersion = Immersion.full
    var isImmersed = false
    var returnToTable = false
    var didLaunch = false
    var vignette = UserDefaults.standard.bool(forKey: "vignette") {
        didSet { UserDefaults.standard.set(vignette, forKey: "vignette") }
    }
    var overlay = ProcessInfo.processInfo.arguments.contains("--overlay")
    private(set) var attempt = 0

    private var loading: Task<Void, Never>?
    private var materials: Task<CityMaterials, Error>?

    func retry() {
        attempt += 1
        CityTrace.mark("retry \(attempt)")
        loading?.cancel()
        loading = nil
        materials?.cancel()
        materials = nil
        loadError = nil
        Task { await load() }
    }

    func failed(_ error: Error) {
        NSLog("OpenCities: %@", String(describing: error))
        loadError = error is URLError ? "Can’t reach the map server. Check your connection and try again."
            : "The map couldn’t load. Check the server and try again."
    }

    func load() async {
        guard place == nil, !Task.isCancelled else { return }
        guard let server else {
            loadError = "Enter your tile server address in Settings."
            return
        }
        if loading == nil {
            loading = Task { [server] in
                do {
                    CityTrace.mark("manifest begin")
                    let bake = try await Bake.open(server)
                    try Task.checkCancellation()
                    CityTrace.mark("manifest ready")
                    NSLog("OpenCities bake %@", bake.manifest.bakeId)
                    place = bake
                } catch {
                    if !Task.isCancelled { failed(error) }
                }
            }
        }
        await loading?.value
    }

    func surfaces(_ manifest: Manifest) async throws -> CityMaterials {
        if let materials { return try await materials.value }
        let task = Task { try await CityMaterials.standard(groundUV: manifest.photos.last) }
        materials = task
        return try await task.value
    }

    func zoom(by factor: Float) {
        table = table.zoomed(to: table.zoom * factor)
    }
}

/// Each space has its own root, colliders and picking index. Publish a whole set
/// in one main-actor turn, never a mix of partially loaded detail and overview.
@MainActor @Observable
final class CityViewState {
    let root = Entity()
    let metrics = Performance()
    var reduceMotion = false {
        didSet { for part in visible.values { CityMaterials.waterMotion(in: part.entity, enabled: !reduceMotion) } }
    }
    private struct Part {
        let entity: Entity
        let surface: TileSurface
        let trees: [Tree]
        let buildings: TableBuildings?
    }
    @ObservationIgnored private var tableCut: TableCut?
    @ObservationIgnored private var highlighted: String?
    private var visible: [TileKey: Part] = [:]
    private var library = TreeLibrary()
    private var forest: Entity?
    private(set) var lastPlan: TilePlan?
    func startPosition(_ manifest: Manifest) -> SIMD3<Float> {
        #if targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--hotspot") { return [1923, 0, 1277] }
        if ProcessInfo.processInfo.arguments.contains("--wide-hotspot") { return [1365, 0, 1737.5] }
        if ProcessInfo.processInfo.arguments.contains("--cars") { return [-617, 0, 62] }
        if ProcessInfo.processInfo.arguments.contains("--train") { return [3132, 0, 3823] }
        #endif
        return manifest.spawn.feet
    }
    @ObservationIgnored private var airborne = false
    @ObservationIgnored private var hazeUpdate: Task<Void, Never>?

    func updateHaze(altitude: Float) {
        // Only change material bindings when crossing the roofline, not every frame.
        let high = altitude > (airborne ? 20 : 35)
        guard high != airborne else { return }
        airborne = high
        hazeUpdate?.cancel()
        hazeUpdate = Task { [weak self] in
            guard let self else { return }
            if let forest { CityMaterials.flightHaze(in: forest, enabled: high) }
            for part in visible.values {
                do { try await metrics.beforeInstall() } catch { return }
                guard !Task.isCancelled else { return }
                CityMaterials.flightHaze(in: part.entity, enabled: high)
            }
        }
    }

    private var store: TileStore?
    private var highlighting: Task<Void, Never>?
    private var server: URL?
    private let aerial = GroundPhotos()
    private(set) var scene: CitySurface?
    private(set) var revision = 0
    private(set) var initialFlight: Flight?
    var ready: Bool { scene != nil }
    private var installedAttempt: Int?

    func canNavigate(_ model: AppModel) -> Bool {
        ready && installedAttempt == model.attempt && model.loadError == nil
    }

    struct PhotoRequest: Equatable {
        let base: URL
        let attempt: Int
        let plan: PhotoPlan
    }

    func photoRequest(_ model: AppModel, focus: SIMD2<Float>?, altitude: Float = 0,
                      tableZoom: Float? = nil) -> PhotoRequest? {
        guard let place = model.place else { return nil }
        let start = startPosition(place.manifest)
        let plan = PhotoPlan(place.manifest.photos, focus: focus ?? [start.x, start.z],
                             altitude: altitude, tableZoom: tableZoom, previous: aerial.requested)
        return PhotoRequest(base: place.base, attempt: model.attempt, plan: plan)
    }

    func loadPhotos(_ request: PhotoRequest?, model: AppModel) async {
        guard let request, let place = model.place, request.base == place.base,
              request.attempt == model.attempt else { return }
        do {
            try await aerial.update(request.plan, bake: place) {
                for part in visible.values {
                    try await metrics.beforeInstall()
                    try Task.checkCancellation()
                    guard request.attempt == model.attempt else { throw CancellationError() }
                    aerial.apply(to: part.entity, airborne: airborne)
                }
            }
        } catch {
            // A missing photo must not disable navigation on valid terrain.
            if !Task.isCancelled { NSLog("OpenCities photos: %@", String(describing: error)) }
        }
    }

    func update(_ model: AppModel, plan: TilePlan?, immersive: Bool) async {
        let attempt = model.attempt
        await model.load()
        guard let place = model.place, !Task.isCancelled, attempt == model.attempt else { return }
        let base = place.base
        metrics.loading = 0
        do {
            let materials = try await model.surfaces(place.manifest)
            try Task.checkCancellation()
            guard attempt == model.attempt else { return }
            if base != server {
                store = TileStore(bake: place)
                library = TreeLibrary()
                lastPlan = nil
                server = base
            }
            guard let store else { return }
            let overview = TilePlan.overview(place.manifest)
            if !ready && !immersive {
                try await install(overview, store, place, materials, model, immersive, attempt: attempt)
            }
            guard let plan else { return }
            if !immersive { try await Task.sleep(for: .milliseconds(180)) }
            try await install(plan, store, place, materials, model, immersive, attempt: attempt)
            if !Task.isCancelled, attempt == model.attempt { installedAttempt = attempt }
        } catch {
            if !Task.isCancelled, attempt == model.attempt {
                metrics.loading = 0
                model.failed(error)
            }
        }
    }

    private func install(_ plan: TilePlan, _ store: TileStore, _ place: Bake,
                         _ materials: CityMaterials, _ model: AppModel, _ immersive: Bool, attempt: Int) async throws {
        guard attempt == model.attempt else { throw CancellationError() }
        guard !plan.keys.isEmpty else {
            CityTrace.mark("tiles FAILED empty plan: \(plan.meshTriangles) triangles, budget \(plan.staticBudget)")
            throw GLBError("Map exceeds the geometry budget.")
        }
        guard plan != lastPlan else { return }
        let sameTiles = Set(plan.keys) == Set(visible.keys)
        let start = ContinuousClock.now
        var next = visible.filter { plan.keys.contains($0.key) }
        let missing = plan.keys.filter { next[$0] == nil }
        CityTrace.mark("tiles begin \(missing.count) missing")
        var wait = Duration.zero
        var staging = Duration.zero
        metrics.loading = missing.count
        try await withThrowingTaskGroup(of: (TileKey, Tile, TileSurface).self) { group in
            var queued = 0
            for i in missing.indices {
                try Task.checkCancellation()
                while queued < min(i + 3, missing.count) {
                    let key = missing[queued]
                    group.addTask {
                        let (tile, surface) = try await store.prepare(key)
                        return (key, tile, surface)
                    }
                    queued += 1
                }
                let waiting = ContinuousClock.now
                guard let (key, tile, surface) = try await group.next() else { throw CancellationError() }
                wait += waiting.duration(to: .now)
                let building = ContinuousClock.now
                let buildings = immersive ? nil : TableBuildings(index: surface.index)
                let entity = try await CityBuilder.entity(for: [tile], materials: materials, table: buildings) {
                    try await self.metrics.beforeInstall()
                }
                try Task.checkCancellation()
                guard attempt == model.attempt else { throw CancellationError() }
                if let tableCut { buildings?.update(tableCut) }
                next[key] = Part(entity: entity, surface: surface, trees: tile.trees, buildings: buildings)
                staging += building.duration(to: .now)
                metrics.loading -= 1
            }
        }
        CityTrace.mark("tiles staged: waiting \(wait), mesh and colliders \(staging)")
        try Task.checkCancellation()
        CityTrace.mark("tree prototypes begin")
        let trees = try await library.stage(plan.keys.compactMap { next[$0]?.trees },
                                            plan: plan, store: store, materials: materials) {
            try await self.metrics.beforeInstall()
        }
        CityTrace.mark("tree prototypes ready")
        try Task.checkCancellation()
        guard attempt == model.attempt else { throw CancellationError() }
        let scene = CitySurface(plan.keys.compactMap { key in
            immersive && key.entry.tier == "overview" ? nil : next[key]?.surface
        })
        let first = !ready
        if immersive && first {
            let spawn = place.manifest.spawn
            let feet = startPosition(place.manifest)
            guard let flight = await Task.detached(operation: { () -> Flight? in
                guard let landing = scene.landing(near: feet) else { return nil }
                #if targetEnvironment(simulator)
                let args = ProcessInfo.processInfo.arguments
                if args.contains("--cars") { return Flight(at: landing, facing: 30) }
                if args.contains("--train") { return Flight(at: landing, facing: 90) }
                #endif
                return Flight.street(at: landing, facing: spawn.facing, over: scene)
            }).value else {
                throw GLBError("No open street found. Return to the table and check your tile server.")
            }
            try Task.checkCancellation()
            guard attempt == model.attempt else { throw CancellationError() }
            let landing = flight.position
            initialFlight = flight
            root.orientation = flight.orientation
            root.position = flight.orientation.act(-landing)
            metrics.focus = [landing.x, landing.z]
            NSLog("OpenCities landing \(landing), yaw \(flight.yaw) rad")
        } else if immersive && scene.ground(at: metrics.focus) == nil {
            throw GLBError("Missing ground under the viewer. Keeping the previous streets.")
        }
        for (key, part) in visible where next[key] == nil { part.entity.removeFromParent() }
        forest?.removeFromParent()
        forest = trees.entity
        if airborne { CityMaterials.flightHaze(in: trees.entity, enabled: true) }
        root.addChild(trees.entity)
        lastPlan = plan
        for (key, part) in next where visible[key] == nil {
            if let tableCut { part.buildings?.update(tableCut) }
            aerial.apply(to: part.entity, airborne: airborne)
            CityMaterials.waterMotion(in: part.entity, enabled: !reduceMotion)
            if airborne { CityMaterials.flightHaze(in: part.entity, enabled: true) }
            root.addChild(part.entity)
        }
        visible = next
        CityTrace.mark("tiles attached")
        metrics.buildMS = Int(start.duration(to: .now) / .milliseconds(1))
        if !sameTiles {
            self.scene = scene
            revision += 1
        }
        metrics.tier = plan.entries.contains { $0.tier == "street" } ? "street" : plan.entries.first?.tier ?? "overview"
        metrics.overview = next.filter { $0.key.entry.tier == "overview" }.values.reduce(0) { $0 + $1.surface.triangles }
        metrics.detail = plan.meshTriangles + trees.triangles - metrics.overview
        metrics.entities = next.values.reduce(trees.entity.children.count) { $0 + $1.entity.children.count }
        #if targetEnvironment(simulator)
        let groups = trees.entity.children.map(\.name).sorted().joined(separator: ",")
        NSLog("OpenCities meshes \(plan.meshTriangles), trees \(trees.triangles) \(groups)")
        NSLog("OpenCities tiles %@", plan.keys.map(\.file).joined(separator: ","))
        #endif
        NSLog("OpenCities \(metrics.tier) \(next.count) tiles, \(metrics.overview + metrics.detail) triangles in \(metrics.buildMS) ms")
        if !sameTiles { highlight(model.selection, offset: immersive ? 0.05 : min(2, 0.0005 / root.scale.x)) }
    }

    func fitBuildings(_ cut: TableCut) {
        tableCut = cut
        for part in visible.values { part.buildings?.update(cut) }
        if let highlighted {
            root.children.first { $0.name == CityBuilder.highlightName }?.isEnabled = shows(highlighted)
        }
    }

    func shows(_ id: String) -> Bool {
        visible.values.contains { $0.buildings?.shows(id) == true }
    }

    func highlight(_ selection: String?, offset: Float) {
        guard let scene else { return }
        highlighted = selection
        highlighting?.cancel()
        highlighting = Task {
            let triangles = await Task.detached { selection.map { scene.triangles(id: $0) } ?? [] }.value
            await CityBuilder.highlight(triangles, on: root, offset: offset)
            if !Task.isCancelled, let selection, tableCut != nil {
                root.children.first { $0.name == CityBuilder.highlightName }?.isEnabled = shows(selection)
            }
        }
    }
}
