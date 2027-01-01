import SwiftUI
import WidgetKit

@main
struct PrayerWarriorWidgets: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        HourWidget()
        YourDayWidget()
        GospelWidget()
        FeastLineWidget()
        NextPrayerWidget()
    }
}
