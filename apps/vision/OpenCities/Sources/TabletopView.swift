import OpenCitiesKit
import RealityKit
import SwiftUI

/// The whole city on a table: drag to pan, pinch with two hands to zoom and turn, tap a building.
struct TabletopView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismissWindow) private var dismissWindow
    @Environment(\.openWindow) private var openWindow
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Scales, turns and moves the city. Its children stay in city meters.
    @State private var city = CityViewState()
    @State private var base = TableBase()
    @State private var aspect: Float = 1
    private var table: Entity { city.root }
    /// Table meters per city meter.
    private var scale: Float { table.scale.x }

    // Where each gesture began. Cleared when it ends or the system cancels it.
    @State private var dragStart: TableTransform?
    @State private var zoomStart: Float?
    @State private var yawStart: Float?
    @GestureState private var dragging = false
    @GestureState private var magnifying = false
    @GestureState private var rotating = false

    private var plan: TilePlan? {
        guard let manifest = model.place?.manifest else { return nil }
        let extent = manifest.extent
        let size = extent.max - extent.min
        let radius = max(size.x, size.y) * aspect / (2 * model.table.zoom)
        let yaw = model.table.yaw
        return .tabletop(manifest, focus: model.table.focus, radius: radius * (abs(sin(yaw)) + abs(cos(yaw))),
                         previous: city.lastPlan)
    }

    var body: some View {
        let photos = city.photoRequest(model, focus: model.table.focus, tableZoom: model.table.zoom)
        GeometryReader3D { proxy in
            RealityView { content, _ in
                content.add(base.root)
                content.add(table)
                city.metrics.start(content, immersive: false)
            } update: { content, attachments in
                let volume = content.convert(proxy.frame(in: .local), from: .local, to: .scene)
                layout(in: volume)
                if let card = attachments.entity(for: "building") {
                    if card.parent == nil {
                        card.components.set(BillboardComponent())
                        content.add(card)
                    }
                    if let id = model.selection, city.shows(id), let roof = city.scene?.roof(of: id) {
                        let point = table.convert(position: roof, to: nil)
                        let size = card.visualBounds(relativeTo: card).extents
                        card.position = TableTransform.card(above: point, size: [size.x, size.y], volume: volume.extents)
                        card.isEnabled = true
                    } else {
                        card.isEnabled = false
                    }
                }
            } attachments: {
                Attachment(id: "building") {
                    if let id = model.selection { BuildingCard(id: id).environment(model) }
                }
            }
            .gesture(tap)
            .simultaneousGesture(drag)
            .simultaneousGesture(magnify)
            .simultaneousGesture(rotate)
        }
        .onChange(of: dragging) { if !dragging { dragStart = nil } }
        .onChange(of: magnifying) { if !magnifying { zoomStart = nil } }
        .onChange(of: rotating) { if !rotating { yawStart = nil } }
        .onChange(of: model.selection) { showSelection() }
        .onAppear {
            city.reduceMotion = reduceMotion
            dismissWindow(id: SceneID.main)
        }
        .onChange(of: reduceMotion) { city.reduceMotion = reduceMotion }
        .onDisappear {
            base.stop()
            city.metrics.stop()
            if !model.isImmersed { openWindow(id: SceneID.main) }
        }
        .task(id: Request(plan: plan, server: model.server, attempt: model.attempt)) {
            await city.update(model, plan: plan, immersive: false)
        }
        .task(id: photos) { await city.loadPhotos(photos, model: model) }
        .overlay {
            if let error = model.loadError {
                MapLoadFailure(message: error, retry: model.retry).padding().glassBackgroundEffect()
            } else if !city.ready {
                ProgressView("Loading map…")
            }
        }

        .ornament(attachmentAnchor: .scene(.bottomFront)) { controls }
        .ornament(attachmentAnchor: .scene(.topFront)) {
            if model.overlay { PerformanceOverlay(metrics: city.metrics) }
        }
    }

    private struct Request: Equatable {
        let plan: TilePlan?
        let server: URL?
        let attempt: Int
    }

    private var controls: some View {
        VStack(spacing: 8) {
            HStack {
                Button("Back to places", systemImage: "chevron.backward") { dismissWindow(id: SceneID.tabletop) }
                Text("San Francisco").font(.headline)
                Image(systemName: "location.north.fill")
                    .rotationEffect(.radians(-Double(model.table.yaw)))
                    .accessibilityLabel("North")
                Text("\(model.table.zoom, specifier: "%.1f")×").monospacedDigit()
                Button("Zoom out", systemImage: "minus.magnifyingglass") { model.zoom(by: 1 / 1.5) }
                    .disabled(model.table.zoom <= TableTransform.zoomRange.lowerBound)
                Button("Zoom in", systemImage: "plus.magnifyingglass") { model.zoom(by: 1.5) }
                    .disabled(model.table.zoom >= TableTransform.zoomRange.upperBound)
                Button("Reset view", systemImage: "arrow.counterclockwise") { model.table = TableTransform() }
                ImmersiveButton()
            }
            .hoverEffectGroup()
            MapCredit()
        }
        .labelStyle(.iconOnly)
        .padding()
        .glassBackgroundEffect()
    }

    private func layout(in volume: BoundingBox) {
        guard let place = model.place, min(volume.extents.x, volume.extents.z) > 0.002 else { return }
        let extent = place.manifest.extent
        let size = extent.max - extent.min
        let fit = min(volume.extents.x, volume.extents.z) / max(size.x, size.y, 1)
        let scale = fit * model.table.zoom
        let ratio = max(volume.extents.x, volume.extents.z) / min(volume.extents.x, volume.extents.z)
        if ratio != aspect { Task { aspect = ratio } }
        city.metrics.zoom = model.table.zoom
        city.metrics.focus = model.table.focus
        let ground = city.scene?.terrain(at: model.table.focus) ?? 0
        // RealityKit's volume is centered at the scene origin. SwiftUI's local depth
        // can shift forward by half the volume after the ornaments appear.
        let top = SIMD3<Float>(0, TableBase.thickness - volume.extents.y / 2, 0)
        let center = top + SIMD3<Float>(0, 0.001 + min(0.085, ground * scale), 0)
        table.transform = Transform(scale: SIMD3(repeating: scale), rotation: model.table.rotation,
                                    translation: model.table.translation(scale: scale, ground: ground, base: center))
        city.fitBuildings(TableCut(pose: model.table, size: volume.extents, scale: scale, originY: table.position.y))
        if let scene = city.scene {
            base.update(top: top, size: [volume.extents.x, volume.extents.z], pose: model.table,
                        scale: scale, datum: table.position.y - top.y, centerHeight: center.y - top.y,
                        scene: scene, revision: city.revision)
        }
    }

    /// A narrow terrain-following lip with an opaque underside, in volume meters.
    @MainActor
    private final class TableBase {
        static let thickness: Float = 0.012
        let root = Entity()
        private let plate: ModelEntity
        private let rim = ModelEntity()
        private let finish: UnlitMaterial
        private var pending: Task<Void, Never>?
        private var last: Shape?

        private struct Shape: Equatable {
            let size: SIMD2<Float>
            let pose: TableTransform
            let revision: Int
        }

        init() {
            let material = UnlitMaterial(color: .init(red: 0.31, green: 0.36, blue: 0.38, alpha: 1))
            finish = material
            plate = ModelEntity(mesh: .generateBox(size: 1), materials: [material])
            root.isEnabled = false
            root.addChild(plate)
            root.addChild(rim)
        }

        func stop() {
            pending?.cancel()
            pending = nil
            last = nil
        }

        func update(top: SIMD3<Float>, size: SIMD2<Float>, pose: TableTransform,
                    scale: Float, datum: Float, centerHeight: Float, scene: CitySurface, revision: Int) {
            root.position = top
            root.isEnabled = true
            let shape = Shape(size: size, pose: pose, revision: revision)
            guard last != shape else { return }
            let inset = size - SIMD2<Float>(repeating: 0.001)
            plate.scale = [inset.x, Self.thickness - 0.001, inset.y]
            plate.position.y = -(Self.thickness - 0.001) / 2
            // Fall back to the plate until the edge has been fitted to the new cut.
            stop()
            last = shape
            plate.isEnabled = true
            rim.isEnabled = false
            pending = Task { [weak self] in
                do {
                    try await Task.sleep(for: .milliseconds(65))
                    let edge = try await Self.sample(pose, inset, scale, datum, scene)
                    try Task.checkCancellation()
                    var descriptor = MeshDescriptor(name: "Terrain edge")
                    // Wind the fan downward so it closes the underside without
                    // ever drawing over a valley between two hills.
                    let center = UInt32(edge.count * 2)
                    var positions: [SIMD3<Float>] = []
                    var indices: [UInt32] = []
                    for (i, p) in edge.enumerated() {
                        let a = UInt32(i * 2), b = UInt32(((i + 1) % edge.count) * 2)
                        positions += [[p.x, p.y - Self.thickness + 0.001, p.z], p]
                        indices += [a, a + 1, b, a + 1, b + 1, b, center, a, b]
                    }
                    positions.append([0, centerHeight - Self.thickness + 0.001, 0])
                    descriptor.positions = .init(positions)
                    descriptor.primitives = .triangles(indices)
                    let mesh = try await MeshResource(from: [descriptor])
                    guard let self, !Task.isCancelled else { return }
                    rim.model = ModelComponent(mesh: mesh, materials: [finish])
                    rim.isEnabled = true
                    plate.isEnabled = edge.contains { $0.y == 0 }
                } catch {
                    if !Task.isCancelled { NSLog("Table edge: %@", error.localizedDescription) }
                }
            }
        }

        private nonisolated static func sample(_ pose: TableTransform, _ size: SIMD2<Float>, _ scale: Float,
                                               _ datum: Float, _ scene: CitySurface) async throws -> [SIMD3<Float>] {
            try pose.rim(size: size, scale: scale, datum: datum, terrain: scene.terrain(at:))
        }
    }

    private func showSelection() {
        city.highlight(model.selection, offset: min(2, 0.0005 / scale))
    }

    private var tap: some Gesture {
        SpatialTapGesture()
            .targetedToAnyEntity()
            .onEnded { value in
                let point = value.convert(value.location3D, from: .local, to: table)
                let id = city.scene?.pick(point: point, tolerance: min(15, max(0.25, 0.003 / scale)))
                model.selection = id.flatMap { city.shows($0) ? $0 : nil }
            }
    }

    private var drag: some Gesture {
        DragGesture()
            .targetedToAnyEntity()
            .updating($dragging) { _, state, _ in state = true }
            .onChanged { value in
                // A second hand turns this into a zoom or a turn.
                guard !magnifying, !rotating, let place = model.place else { return }
                let start = dragStart ?? model.table
                dragStart = start
                let delta = value.convert(value.location3D, from: .local, to: .scene)
                    - value.convert(value.startLocation3D, from: .local, to: .scene)
                model.table.focus = start.panned(by: delta, scale: scale, limits: place.manifest.extent).focus
            }
    }

    private var magnify: some Gesture {
        MagnifyGesture()
            .targetedToAnyEntity()
            .updating($magnifying) { _, state, _ in state = true }
            .onChanged { value in
                let start = zoomStart ?? model.table.zoom
                zoomStart = start
                model.table = model.table.zoomed(to: start * Float(value.magnification))
            }
    }

    private var rotate: some Gesture {
        RotateGesture3D(constrainedToAxis: .y)
            .targetedToAnyEntity()
            .updating($rotating) { _, state, _ in state = true }
            .onChanged { value in
                let start = yawStart ?? model.table.yaw
                yawStart = start
                // SwiftUI's y axis points down, which leaves turns around it unchanged in RealityKit.
                model.table.yaw = start + Float(value.rotation.angle.radians) * (value.rotation.axis.y < 0 ? -1 : 1)
            }
    }
}
