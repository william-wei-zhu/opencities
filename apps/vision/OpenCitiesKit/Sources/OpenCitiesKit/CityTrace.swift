import Foundation

/// Process-wide footprint, not attributed allocations. Adjacent marks bracket
/// one phase; concurrent render work can still change the total.
public enum CityTrace {
    public static func mark(_ phase: String) {
        #if targetEnvironment(simulator)
        NSLog("OpenCities phase %@ at %.1f ms, %d MiB", phase,
              ProcessInfo.processInfo.systemUptime * 1000, footprint())
        #endif
    }

    public static func footprint() -> Int {
        var info = task_vm_info_data_t()
        var count = mach_msg_type_number_t(MemoryLayout.size(ofValue: info) / MemoryLayout<integer_t>.stride)
        let capacity = Int(count)
        let status = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: capacity) {
                task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count)
            }
        }
        return status == KERN_SUCCESS ? Int(info.phys_footprint / 1_048_576) : -1
    }
}
