import OpenCitiesKit
import RealityKit
import SwiftUI
import GameController

@MainActor @Observable
private final class Pilot {
    @ObservationIgnored var flight: Flight?
    @ObservationIgnored var traffic: Traffic?
    @ObservationIgnored var paused = true
    @ObservationIgnored var offset = SIMD3<Float>.zero
    @ObservationIgnored var subscription: EventSubscription?
    @ObservationIgnored var turnArmed = true
    @ObservationIgnored var landingPressed = false
    @ObservationIgnored var previewTime: Float = 0
    #if targetEnvironment(simulator)
    @ObservationIgnored var previewWalk: Float = 0
    #endif
    var boost = false
    var focus = SIMD2<Float>.zero
    var altitude: Float = 0
    var moving = false

    func pause() {
        paused = true
        offset = .zero
        flight?.stop()
        moving = false
        traffic?.stop()
    }

    func tick(_ dt: Float, in city: CityViewState, model: AppModel) {
        guard !paused, city.canNavigate(model), let surface = city.scene else { return }
        if flight == nil { flight = city.initialFlight }
        guard var flight else { return }
        var input = offset
        var fast = boost
        if !city.reduceMotion, let pad = GCController.current?.extendedGamepad {
            let stick = pad.leftThumbstick
            let vector = SIMD3(stick.xAxis.value, pad.rightTrigger.value - pad.leftTrigger.value, -stick.yAxis.value)
            if simd_length(vector) > 0.15 { input = vector * 0.155 }
            let x = pad.rightThumbstick.xAxis.value
            if abs(x) < 0.4 { turnArmed = true }
            if abs(x) > 0.7 && turnArmed { flight.turn(right: x > 0); turnArmed = false }
            if pad.buttonA.isPressed && !landingPressed { flight.land() }
            landingPressed = pad.buttonA.isPressed
            fast = fast || pad.rightShoulder.isPressed
        }
        #if targetEnvironment(simulator)
        if previewTime > 0 {
            previewTime -= min(dt, 0.05)
            input = [0, 0.2, 0]
            fast = true
        } else if previewWalk > 0 {
            previewWalk -= min(dt, 0.05)
            input = [previewWalk > 4 ? 0.08 : -0.08, 0, 0]
        }
        #endif
        let footing = traffic?.update(flight, over: surface) ?? surface
        city.metrics.movers = traffic?.triangles ?? 0
        city.metrics.moverCount = traffic?.count ?? 0
        if !city.reduceMotion { flight.step(seconds: dt, offset: input, boost: fast, over: footing) }
        city.updateHaze(altitude: flight.altitude)
        let p = flight.position
        if flight.orientation.act(-p) != city.root.position || flight.orientation != city.root.orientation {
            city.root.orientation = flight.orientation
            city.root.position = flight.orientation.act(-p)
            city.metrics.focus = [p.x, p.z]
            if simd_distance(focus, city.metrics.focus) > 65 || abs(altitude - flight.altitude) > 60 {
                focus = city.metrics.focus
                altitude = flight.altitude
            }
        }
        let active = simd_length(flight.velocity) > 2
        if moving != active { moving = active }
        self.flight = flight
    }
}

/// The city at 1:1, with the viewer standing outdoors near the bake's spawn.
struct ImmersiveCityView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismissWindow) private var dismissWindow
    @Environment(\.openWindow) private var openWindow
    @Environment(\.dismissImmersiveSpace) private var dismissSpace
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var root = Entity()
    @State private var sky = CityMaterials.sky()
    @State private var city = CityViewState()
    @State private var leaving = false
    @State private var pilot = Pilot()
    @State private var shade = AnchorEntity(.head)
    @GestureState private var dragging = false
    @Environment(\.scenePhase) private var phase

    private struct Request: Equatable {
        let server: URL?
        let attempt: Int
        let focus: SIMD2<Float>
        let altitude: Float
    }

    private var canMove: Bool { !leaving && phase == .active && city.canNavigate(model) }

    var body: some View {
        let photos = city.photoRequest(model, focus: pilot.flight.map { SIMD2($0.position.x, $0.position.z) },
                                       altitude: pilot.altitude)
        RealityView { content, attachments in
            CityTrace.mark("immersive RealityView created")
            content.add(root)
            city.metrics.start(content, immersive: true)
            #if targetEnvironment(simulator)
            if ProcessInfo.processInfo.arguments.contains("--flight") { pilot.previewTime = 4 }
            if ProcessInfo.processInfo.arguments.contains("--drift") { pilot.previewWalk = 8 }
            #endif
            pilot.subscription = content.subscribe(to: SceneEvents.Update.self) { [weak driver = pilot, weak map = city, weak app = model] event in
                if let map, let app { driver?.tick(Float(event.deltaTime), in: map, model: app) }
            }
            // Keep the fallback sky independent of mesh staging and city visibility.
            sky.isEnabled = model.immersion != .mixed
            content.add(sky)
            root.addChild(city.root)
            if let controls = attachments.entity(for: "controls") {
                controls.position = [0, 1.15, -1.25]
                controls.scale = .init(repeating: 1.45)
                controls.orientation = simd_quatf(angle: -0.32, axis: [1, 0, 0])
                content.add(controls)
            }
            if let overlay = attachments.entity(for: "performance") {
                overlay.position = [-0.83, 2.1, -1.6]
                overlay.scale = .init(repeating: 1.55)
                content.add(overlay)
            }
            if model.vignette, let mask = attachments.entity(for: "shade") {
                mask.position = [0, 0, -0.6]
                mask.scale = .init(repeating: 5)
                shade.addChild(mask)
                shade.isEnabled = false
                content.add(shade)
            }
        } update: { _, _ in
            // Passthrough is the sky in mixed immersion.
            sky.isEnabled = model.immersion != .mixed
            shade.isEnabled = model.vignette && pilot.moving
        } attachments: {
            Attachment(id: "shade") {
                if model.vignette {
                    RadialGradient(colors: [.clear, .black.opacity(0.45)], center: .center, startRadius: 72, endRadius: 170)
                        .frame(width: 420, height: 420).allowsHitTesting(false).accessibilityHidden(true)
                }
            }
            Attachment(id: "controls") { controls }
            Attachment(id: "performance") {
                if model.overlay { PerformanceOverlay(metrics: city.metrics) }
            }
        }
        .gesture(
            SpatialTapGesture()
                .targetedToAnyEntity()
                .onEnded { value in
                    guard canMove else { return }
                    let point = value.convert(value.location3D, from: .local, to: city.root)
                    guard let scene = city.scene else { return }
                    model.selection = scene.pick(point: point, tolerance: 0.25)
                    if model.selection == nil {
                        pilot.flight?.travel(to: [point.x, point.z], over: scene, instantly: reduceMotion)
                    }
                }
        )
        .simultaneousGesture(steer)
        .onChange(of: dragging) { if !dragging { pilot.offset = .zero } }
        .onChange(of: canMove, initial: true) {
            CityTrace.mark("immersive canMove=\(canMove), phase=\(phase), ready=\(city.ready)")
            if canMove { pilot.paused = false }
            else { pilot.pause() }
        }
        .task(id: canMove ? model.attempt : nil) {
            guard canMove, let bake = model.place,
                  let materials = try? await model.surfaces(bake.manifest), !Task.isCancelled,
                  canMove, model.place?.base == bake.base else { return }
            pilot.traffic?.stop()
            let traffic = Traffic()
            pilot.traffic = traffic
            await traffic.run(bake: bake, materials: materials, in: city.root) {
                try await city.metrics.beforeInstall()
            }
            if pilot.traffic === traffic { pilot.traffic = nil }
        }
        .onChange(of: model.selection) { city.highlight(model.selection, offset: 0.05) }
        .onAppear {
            CityTrace.mark("immersive appeared, phase=\(phase)")
            model.isImmersed = true
            city.reduceMotion = reduceMotion
            dismissWindow(id: SceneID.main)
            dismissWindow(id: SceneID.tabletop)
        }
        .onChange(of: reduceMotion) { city.reduceMotion = reduceMotion; pilot.flight?.stop() }
        .task {
            do { try await CityMaterials.daylight(in: root, city: city.root, sky: sky) }
            catch { NSLog("OpenCities lighting: %@", error.localizedDescription) }
        }
        .onDisappear {
            CityTrace.mark("immersive disappeared")
            pilot.pause()
            city.metrics.stop()
            pilot.subscription?.cancel()
            pilot.subscription = nil
            model.isImmersed = false
            if model.returnToTable {
                model.returnToTable = false
                openWindow(id: SceneID.tabletop, value: "sf")
            } else {
                openWindow(id: SceneID.main)
            }
        }
        #if targetEnvironment(simulator)
        .task(id: model.loadError) {
            guard model.loadError != nil, model.attempt == 0,
                  ProcessInfo.processInfo.arguments.contains("--retry") else { return }
            CityTrace.mark("Retry in 10 seconds")
            do { try await Task.sleep(for: .seconds(10)) } catch { return }
            if model.attempt == 0 && model.loadError != nil && !leaving { model.retry() }
        }
        #endif
        .task(id: photos) { await city.loadPhotos(photos, model: model) }
        .task(id: Request(server: model.server, attempt: model.attempt, focus: pilot.focus, altitude: pilot.altitude)) {
            let attempt = model.attempt
            CityTrace.mark("immersive request \(attempt)")
            await model.load()
            guard !Task.isCancelled, attempt == model.attempt, let place = model.place else { return }
            let feet = city.startPosition(place.manifest)
            let center = pilot.flight == nil ? SIMD2(feet.x, feet.z) : pilot.focus
            let plan = TilePlan.immersive(place.manifest, focus: center, altitude: pilot.altitude,
                                          elevation: pilot.flight?.position.y ?? feet.y, previous: city.lastPlan)
            await city.update(model, plan: plan, immersive: true)
        }
    }

    private var steer: some Gesture {
        DragGesture(minimumDistance: 5)
            .targetedToAnyEntity()
            .updating($dragging) { _, state, _ in state = true }
            .onChanged { value in
                guard canMove else { return }
                let start = value.startInputDevicePose3D?.position ?? value.startLocation3D
                let end = value.inputDevicePose3D?.position ?? value.location3D
                pilot.offset = Flight.pull(from: value.convert(start, from: .local, to: .scene),
                                           to: value.convert(end, from: .local, to: .scene))
            }
            .onEnded { _ in
                if canMove, reduceMotion, let scene = city.scene { pilot.flight?.hop(offset: pilot.offset, over: scene) }
                pilot.offset = .zero
            }
    }

    private var controls: some View {
        VStack {
            if let error = model.loadError {
                MapLoadFailure(message: error, retry: model.retry)
            } else if !city.canNavigate(model) {
                ProgressView("Loading streets…")
            }
            if canMove, let id = model.selection { BuildingCard(id: id).environment(model) }
            HStack(spacing: 12) {
                Button { leave(table: false) } label: { target("Leave", "xmark") }
                if canMove {
                    Button { pilot.flight?.turn(right: false) } label: { target("Turn left 30 degrees", "arrow.turn.up.left") }
                    Button { pilot.flight?.turn(right: true) } label: { target("Turn right 30 degrees", "arrow.turn.up.right") }
                    if !reduceMotion {
                        Toggle(isOn: $pilot.boost) { target("Rush", "hare") }.toggleStyle(.button)
                        Button { pilot.offset = .zero; pilot.flight?.land() } label: { target("Land", "arrow.down.to.line") }
                    }
                }
                ImmersionPicker().pickerStyle(.menu).frame(minWidth: 60, minHeight: 60)
                Button { leave(table: true) } label: { target("Tabletop", "cube") }
            }
            .controlSize(.extraLarge)
            .labelStyle(.iconOnly)
            if canMove {
                Text(reduceMotion ? "Pinch the city and pull down to rise or toward you to move forward. Release to hop."
                     : "Pinch the city and pull down to rise. Pull it toward you to move forward. Release to coast.")
                    .font(.body)
            }
            MapCredit().font(.callout)
        }
        .disabled(leaving)
        .padding()
        .glassBackgroundEffect()
    }

    private func target(_ title: LocalizedStringKey, _ symbol: String) -> some View {
        Label(title, systemImage: symbol).frame(minWidth: 60, minHeight: 60).contentShape(.circle)
    }

    private func leave(table: Bool) {
        leaving = true
        model.returnToTable = table
        Task {
            if model.isImmersed { await dismissSpace() }
        }
    }

}
