import SwiftUI
import WidgetKit

@main
struct PrayerWidgets: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        HourWidget()
        YourDayWidget()
        GospelWidget()
        FeastLineWidget()
        NextPrayerWidget()
    }
}
