"use client";

import { useEffect, useRef, useState } from "react";
import { TitlePage, TourOffer, WelcomeName, WelcomeReminders, WelcomeSize } from "./welcome/Pages";
import { WelcomeVoice } from "./welcome/VoiceStep";
import { canOfferHomeScreen, HomeScreenSheet } from "./welcome/HomeScreenSheet";
import { startTour, Tour } from "./welcome/Tour";
import { useRestOfPageStill } from "./welcome/parts";

// Settings replays the tour with this.
export { startTour };

// The title page, the welcome and the offer of the tour are shown the first time the
// app is ever opened on a phone or computer. After that the app opens straight on the day.
const SHOWN_KEY = "pw-splash-shown";

type Stage = "title" | "name" | "size" | "remind" | "voice" | "offer";

export function SplashScreen() {
  const [stage, setStage] = useState<Stage | null>(null);
  const [touring, setTouring] = useState(false);
  const [sheet, setSheet] = useState(false);
  // The home screen is offered once, when a new person's welcome (and tour) is over.
  const sheetDue = useRef(false);
  const mine = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let shown = false;
    // A kept name or prayer day means they've been here before.
    try { shown = !!(localStorage.getItem(SHOWN_KEY) ?? localStorage.getItem("ora_user_name") ?? localStorage.getItem("ora-journey")); } catch { shown = true; }
    if (shown) return;
    try { localStorage.setItem(SHOWN_KEY, "1"); } catch { /* blocked */ }
    sheetDue.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStage("title");
  }, []);

  // The tour can also be started from Settings, long after the welcome.
  useEffect(() => {
    const began = () => setTouring(true);
    window.addEventListener("pw-tour-start", began);
    return () => window.removeEventListener("pw-tour-start", began);
  }, []);

  function offerHomeScreen() {
    if (!sheetDue.current) return;
    sheetDue.current = false;
    if (canOfferHomeScreen()) setSheet(true);
  }
  /** The welcome is over, with or without the tour. */
  function leave(withTour: boolean) {
    setStage(null);
    if (withTour) startTour();
    else offerHomeScreen();
  }

  useRestOfPageStill(mine, stage != null || touring || sheet);

  return (
    <div ref={mine}>
      {stage === "title" && <TitlePage onOpen={() => setStage("name")} />}
      {stage === "name" && <WelcomeName onNext={() => setStage("size")} onSkip={() => leave(false)} />}
      {stage === "size" && <WelcomeSize onNext={() => setStage("remind")} onSkip={() => leave(false)} />}
      {stage === "remind" && <WelcomeReminders onNext={() => setStage("voice")} />}
      {stage === "voice" && <WelcomeVoice onNext={() => setStage("offer")} />}
      {stage === "offer" && <TourOffer onYes={() => leave(true)} onNo={() => leave(false)} />}
      <Tour onEnd={() => { setTouring(false); offerHomeScreen(); }} />
      {sheet && <HomeScreenSheet onClose={() => setSheet(false)} />}
    </div>
  );
}
