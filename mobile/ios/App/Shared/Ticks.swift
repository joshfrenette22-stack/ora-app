import Foundation
import WidgetKit

/// Only the four marks are shared. Listening time and the rest of ora-journey
/// are owned by the app and never cross the native bridge.
enum Ticks {
    static let keys: [(key: String, name: String, path: String)] = [
        ("readings", "Mass readings", "/readings"), ("rosary", "The Rosary", "/rosary"),
        ("hours", "The Hours", "/hours"), ("devotion", "A devotion", "/pray")
    ]
    private static let valid = Set(keys.map(\.key))

    struct Change: Codable, Equatable {
        let id: String
        let iso: String
        let key: String
        let on: Bool
    }

    static func done(_ iso: String = DayStore.iso()) -> Set<String> {
        WidgetStore.snapshot().done[iso] ?? []
    }

    static func toggle(_ key: String, iso: String) {
        guard valid.contains(key), iso == DayStore.iso() else { return }
        do {
            try WidgetStore.update { state in
                guard state.visited else { throw WidgetStore.Failure.invalid }
                let on = !state.done[iso, default: []].contains(key)
                if on { state.done[iso, default: []].insert(key) }
                else { state.done[iso, default: []].remove(key) }
                // Coalesce repeated taps. A late acknowledgement can never
                // remove a newer change because the new value has a new ID.
                state.pending.removeAll { $0.iso == iso && $0.key == key }
                state.pending.append(Change(id: UUID().uuidString, iso: iso, key: key, on: on))
            }
            #if !WIDGET_STORE_TEST
            WidgetCenter.shared.reloadTimelines(ofKind: "YourDay")
            #endif
        } catch {
            // Never present an optimistic change that was not saved.
            return
        }
    }

    static func sync(iso: String, done: [String], ack: [String], days: [Day]) throws -> [Change] {
        let now = Date()
        guard iso == DayStore.iso(now), done.count <= keys.count,
              Set(done).isSubset(of: valid), days.count <= 2,
              days.allSatisfy({ $0.valid(for: now) }) else { throw WidgetStore.Failure.invalid }
        let acknowledged = Set(ack)
        let result = try WidgetStore.update { state in
            let old = state
            state.visited = true
            state.pending.removeAll { acknowledged.contains($0.id) }
            var current = Set(done)
            for change in state.pending where change.iso == iso {
                if change.on { current.insert(change.key) } else { current.remove(change.key) }
            }
            state.done[iso] = current
            for day in days { state.keep(day) }
            return (state.pending, old != state)
        }
        #if !WIDGET_STORE_TEST
        if result.1 { WidgetCenter.shared.reloadAllTimelines() }
        #endif
        return result.0
    }
}
