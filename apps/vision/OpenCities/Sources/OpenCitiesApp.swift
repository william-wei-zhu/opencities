import SwiftUI

@main
struct OpenCitiesApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup(id: SceneID.main) {
            MainView().environment(model)
        }
        .defaultSize(width: 1000, height: 560)

        // Opening it with the same value brings the open volume forward instead of adding another.
        WindowGroup(id: SceneID.tabletop, for: String.self) { _ in
            TabletopView().environment(model)
                .frame(minWidth: 720, maxWidth: 1650, minHeight: 380, maxHeight: 880)
                .frame(minDepth: 720, maxDepth: 1650)
        }
        .windowStyle(.volumetric)
        .restorationBehavior(.disabled)
        .defaultLaunchBehavior(.suppressed)
        .defaultSize(width: 1.15, height: 0.56, depth: 1.15, in: .meters)
        .windowResizability(.contentSize)
        .volumeWorldAlignment(.gravityAligned)

        ImmersiveSpace(id: SceneID.immersive) {
            ImmersiveCityView().environment(model)
        }
        .immersionStyle(selection: immersionStyle, in: .mixed, .progressive, .full)
    }

    private var immersionStyle: Binding<any ImmersionStyle> {
        Binding(get: { model.immersion.style }, set: { model.immersion = Immersion($0) })
    }
}
