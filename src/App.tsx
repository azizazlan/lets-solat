import {
  createEffect,
  createMemo,
  createSignal,
  onMount,
  onCleanup,
  Show,
  Switch,
  Match,
} from "solid-js";
import type { Component } from "solid-js";
import { useTimer } from "@/services/timer";
import { useSettings, saveSettings } from "@/services/settings";
import { loadTodayPrayers } from "@/services/prayers";
import { timeToDate } from "@/utils/time";
import LeftPanel from "@/components/LeftPanel";
import RightPanel from "@/components/RightPanel";
import BlackoutPanel from "@/components/BlackoutPanel";
import PostIqamahPanel from "@/components/PostIqamahPanel";
import PosterPanel from "@/components/PosterPanel";
import CountdownPanel from "@/components/CountdownPanel";
import SettingsModal from "@/components/settings/SettingsModal";
import SettingsPanel from "@/components/SettingsPanel";
import EnableSoundModal from "@/components/EnableSoundModal";
import { isNotificationEnabled } from "@/utils/notification";


const App: Component = () => {
  const [openSettings, setOpenSettings] = createSignal<boolean>(false);
  const settings = useSettings;
  const timer = useTimer();
  const nextPrayer = createMemo(() => timer.nextPrayer());
  const lastPrayer = createMemo(() => timer.lastPrayer());
  const syurukPrayer = createMemo(() =>
    timer.prayers().find((p) => p.en === "Syuruk"),
  );
  const syurukDate = createMemo(() => {
    const s = syurukPrayer();
    return s ? timeToDate(s.time) : undefined;
  });
  // Duha date (20 min after Syuruk)
  const duhaDate = createMemo(() => {
    const syuruk = syurukPrayer();
    if (!syuruk) return undefined;
    return new Date(timeToDate(syuruk.time).getTime() + 20 * 60 * 1000);
  });

  onMount(async () => {
    const todayPrayers = await loadTodayPrayers();
    if (!todayPrayers) {
      console.warn("No prayers found for today");
      return;
    }
    timer.setPrayersWithDate(todayPrayers);
    timer.startTimer();
  });

  const posterImageUrls = () => settings().poster?.imageUrls ?? [];

  const handleOpenModal = () => {
    setOpenSettings(true);
  };

  return (
    <div class="flex flex-row w-full h-full transition-opacity duration-300">
      <SettingsPanel handleOpenModal={handleOpenModal} />
      <Show when={!isNotificationEnabled()}>
        <EnableSoundModal />
      </Show>
      <Show when={openSettings()}>
        <SettingsModal
          initialValues={useSettings()}
          onClose={() => setOpenSettings(false)}
          onSave={(values) => saveSettings(values)}
        />
      </Show>
      <Switch>
        <Match when={timer.phase() === "BLACKOUT"}>
          <BlackoutPanel />
        </Match>
        <Match when={timer.phase() === "DISPLAY_POSTER"}>
          <PosterPanel
            imageUrls={posterImageUrls()}
            currentIndex={timer.posterIndex()}
          />
        </Match>
        <Match when={timer.phase() === "POST_IQAMAH"}>
          <PostIqamahPanel />
        </Match>
        <Match when={timer.phase() === "DISPLAY_COUNTDOWN"}>
          <CountdownPanel
            now={timer.now}
            countdownSeconds={timer.countdownSeconds}
            nextPrayer={nextPrayer}
          />
        </Match>
        <Match
          when={
            timer.phase() !== "BLACKOUT" && timer.phase() !== "POST_IQAMAH"
          }
        >
          <LeftPanel
            phase={timer.phase()}
            now={timer.now}
            filteredPrayers={timer.filteredPrayers}
            nextPrayer={nextPrayer}
            duhaDate={duhaDate}
            syurukDate={syurukDate}
          />
          <RightPanel
            phase={timer.phase()}
            countdownSeconds={timer.countdownSeconds}
            prayer={nextPrayer()}
            lastPrayer={lastPrayer}
            nextPrayer={nextPrayer}
            filteredPrayers={timer.filteredPrayers}
          />
        </Match>
      </Switch>
    </div>
  );
};

export default App;
