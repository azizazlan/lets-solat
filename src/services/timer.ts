import { createSignal, createMemo } from "solid-js";
import type { Prayer } from "@/types/prayers";
import { timeToDate } from "@/utils/time";
import { playAlarm } from "@/utils/notification"; // adjust path
import { getIqamahDuration, isPosterEnabled, getPosterCount, isCountdownActive } from "@/services/settings";
import { envNumber } from "@/utils/common";
import { loadTodayPrayers } from "@/services/prayers";

export type Phase =
  | "WAITING_AZAN"
  | "DISPLAY_POSTER"
  | "DISPLAY_APP_EVENTS"
  | "DISPLAY_PRAYER_TIMES"
  | "DISPLAY_COUNTDOWN"
  | "IQAMAH"
  | "POST_IQAMAH"
  | "BLACKOUT";

const DISPLAY_PHASES: Phase[] = [
  "WAITING_AZAN",
  "DISPLAY_POSTER",
  "DISPLAY_APP_EVENTS",
  "DISPLAY_PRAYER_TIMES",
  "DISPLAY_COUNTDOWN",
];

function getPhaseDuration(phase: Phase): number {
  const base: Record<Phase, number> = {
    WAITING_AZAN: 15000,
    DISPLAY_POSTER: 25000,
    DISPLAY_APP_EVENTS: 10000,
    DISPLAY_PRAYER_TIMES: 15000,
    DISPLAY_COUNTDOWN: 20000,
    IQAMAH: 0,
    POST_IQAMAH: 0,
    BLACKOUT: 0,
  };
  return base[phase];
}

// 10 seconds oscillates between WAITING_AZAN and BETWEEN_WAITING_AZAN
export const BETWEEN_DURATION = envNumber(
  import.meta.env.VITE_BETWEEN_AZAN_INTERVAL,
  10000, // default fallback (ms)
);
let displayEnd: number | null = null;
let displayIndex = 0;
let posterCycleIndex = 0;

const nextDisplayPhase = () => {
  displayIndex = (displayIndex + 1) % DISPLAY_PHASES.length;
  return DISPLAY_PHASES[displayIndex];
};

/* =======================
   TOLERANCES (CRITICAL)
======================= */
const AZAN_TOLERANCE_MS = 1000; // wall-clock sensitive
const PHASE_TOLERANCE_MS = 700; // relative timers

export const IQAMAH_IMAGE_DURATION = envNumber(
  import.meta.env.VITE_IQAMAH_IMAGE_DURATION,
  10000, // default fallback (ms)
);

export const POST_IQAMAH_DURATION = envNumber(
  import.meta.env.VITE_POST_IQAMAH_DURATION,
  60000, // default fallback (ms)
);

export const BLACKOUT_DURATION = envNumber(
  import.meta.env.VITE_BLACKOUT_DURATION,
  60000, // default fallback (ms)
);

export function useTimer(imageCount = 14) {
  /* =======================
     STATE
  ======================= */
  const [now, setNow] = createSignal(new Date());
  const [prayers, setPrayers] = createSignal<Prayer[]>([]);
  const [phase, setPhase] = createSignal<Phase>("WAITING_AZAN");
  const [countdownSeconds, setCountdownSeconds] = createSignal<number>(0);
  const countdown = () => countdownSeconds();
  const [imageIndex, setImageIndex] = createSignal(0);
  const [posterIndex, setPosterIndex] = createSignal(0);
  const [effectiveIqamahDuration, setEffectiveIqamahDuration] = createSignal(
    getIqamahDuration("alasr"),
  );

  let lastLoadedDate: string | null = null;
  const getTodayString = () => new Date().toLocaleDateString("en-GB");

  /* Phase end markers */
  let iqamahEnd: number | null = null;
  let postIqamahEnd: number | null = null;
  let blackoutEnd: number | null = null;
  let iqamahImageEnd: number | null = null;

  /* =======================
     HELPERS
  ======================= */
  const isWithinThreeMinutes = (diffMs: number) => {
    return diffMs <= 3 * 60 * 1000; // 3 minutes
  };

  const filteredPrayers = createMemo(() =>
    prayers().filter((p) => p.en !== "Syuruk"),
  );

  const nextPrayer = createMemo(() => {
    const current = now();
    const list = filteredPrayers();
    if (!list.length) return undefined;

    return list.find((p) => timeToDate(p.time) > current) ?? list[0];
  });

  const lastPrayer = () => {
    const current = now();
    const list = filteredPrayers();
    if (!list.length) return undefined;

    // Find the last prayer that is before the current time
    return (
      [...list].reverse().find((p) => timeToDate(p.time) <= current) ??
      list[list.length - 1]
    );
  };

  const getNextPrayerTime = (current: Date, list: Prayer[]) => {
    if (!list.length) return null;

    const idx = list.findIndex((p) => timeToDate(p.time) > current);
    const isTomorrow = idx === -1;
    const resolvedIndex = idx === -1 ? 0 : idx;

    return timeToDate(list[resolvedIndex].time, isTomorrow ? 1 : 0);
  };

  const tick = () => {
    const current = new Date();
    const nowMs = current.getTime();

    setNow(current);

    /* Reload prayers if the date has changed (midnight rollover) */
    const todayStr = getTodayString();
    if (lastLoadedDate !== todayStr) {
      lastLoadedDate = todayStr;
      loadTodayPrayers().then((newPrayers) => {
        if (newPrayers) {
          setPrayers(newPrayers);
          resetTimer();
        }
      });
    }

    const list = filteredPrayers();
    if (!list.length) return;

    const np = nextPrayer();

    let EFFECTIVE_IQAMAH_DURATION = getIqamahDuration("alasr");

    if (np?.en === "ALFAJR") {
      EFFECTIVE_IQAMAH_DURATION = getIqamahDuration("alfajr");
    } else if (np?.en === "DHUHR") {
      EFFECTIVE_IQAMAH_DURATION = getIqamahDuration("dhuhr");
    } else if (np?.en === "ALASR") {
      EFFECTIVE_IQAMAH_DURATION = getIqamahDuration("alasr");
    } else if (np?.en === "MAGHRIB") {
      EFFECTIVE_IQAMAH_DURATION = getIqamahDuration("maghrib");
    } else if (np?.en === "ALISHA") {
      EFFECTIVE_IQAMAH_DURATION = getIqamahDuration("alisha");
    }

    setEffectiveIqamahDuration(EFFECTIVE_IQAMAH_DURATION);

    switch (phase()) {
      /* =======================
       DISPLAY PHASES
    ======================= */
      case "WAITING_AZAN":
      case "DISPLAY_POSTER":
      case "DISPLAY_APP_EVENTS":
      case "DISPLAY_PRAYER_TIMES":
      case "DISPLAY_COUNTDOWN": {
        const nextPrayerTime = getNextPrayerTime(current, list);
        if (!nextPrayerTime) return;

        const diff = nextPrayerTime.getTime() - nowMs;

        /* =======================
         AZAN TRIGGER
      ======================= */
        if (diff <= AZAN_TOLERANCE_MS) {
          iqamahEnd = nowMs + EFFECTIVE_IQAMAH_DURATION;
          iqamahImageEnd = nowMs + IQAMAH_IMAGE_DURATION;

          setCountdownSeconds(EFFECTIVE_IQAMAH_DURATION / 1000);
          setPhase("IQAMAH");

          displayEnd = null;
          displayIndex = 0;
          posterCycleIndex = 0;

          playAlarm();
          return;
        }

        /* =======================
         PHASE TIMER INIT
      ======================= */
        if (!displayEnd) {
          displayEnd = nowMs + getPhaseDuration(phase());
        }

        const remaining = displayEnd - nowMs;
        const countdownExpired =
          phase() === "DISPLAY_COUNTDOWN" &&
          (!isCountdownActive() || isWithinThreeMinutes(diff));

        /* =======================
         PHASE TRANSITION
      ======================= */
        if (countdownExpired || remaining <= PHASE_TOLERANCE_MS) {
          let next = nextDisplayPhase();
          let guard = 0;

          while (true) {
            const skipPhase =
              (next === "DISPLAY_POSTER" &&
                (isWithinThreeMinutes(diff) || !isPosterEnabled())) ||
              (next === "DISPLAY_COUNTDOWN" &&
                (!isCountdownActive() || isWithinThreeMinutes(diff)));

            if (!skipPhase) break;

            next = nextDisplayPhase();
            guard++;

            if (guard > DISPLAY_PHASES.length) break;
          }

          if (next === "DISPLAY_POSTER") {
            const count = getPosterCount();
            setPosterIndex(posterCycleIndex % count);
            posterCycleIndex = (posterCycleIndex + 1) % Math.max(count, 1);
          }
          displayEnd = nowMs + getPhaseDuration(next);
          setPhase(next);
          return;
        }

        /* =======================
         RAW COUNTDOWN (NO DRIFT)
      ======================= */
        setCountdownSeconds(Math.ceil(diff / 1000));
        return;
      }

      /* =======================
       IQAMAH
    ======================= */
      case "IQAMAH": {
        if (!iqamahEnd) {
          iqamahEnd = nowMs + EFFECTIVE_IQAMAH_DURATION;
          iqamahImageEnd = nowMs + IQAMAH_IMAGE_DURATION;
        }

        if (iqamahImageEnd && nowMs >= iqamahImageEnd) {
          setImageIndex((i) => (i + 1) % imageCount);
          iqamahImageEnd = nowMs + IQAMAH_IMAGE_DURATION;
        }

        const remaining = iqamahEnd - nowMs;

        if (remaining <= PHASE_TOLERANCE_MS) {
          postIqamahEnd = nowMs + POST_IQAMAH_DURATION;
          iqamahEnd = null;
          iqamahImageEnd = null;

          setPhase("POST_IQAMAH");
          return;
        }

        setCountdownSeconds(Math.ceil(remaining / 1000));
        return;
      }

      /* =======================
       POST IQAMAH
    ======================= */
      case "POST_IQAMAH": {
        if (!postIqamahEnd) {
          postIqamahEnd = nowMs + POST_IQAMAH_DURATION;
        }

        const remaining = postIqamahEnd - nowMs;

        if (remaining <= PHASE_TOLERANCE_MS) {
          blackoutEnd = nowMs + BLACKOUT_DURATION;
          postIqamahEnd = null;

          setPhase("BLACKOUT");
          return;
        }

        setCountdownSeconds(Math.ceil(remaining / 1000));
        return;
      }

      /* =======================
       BLACKOUT
    ======================= */
      case "BLACKOUT": {
        if (!blackoutEnd) {
          blackoutEnd = nowMs + BLACKOUT_DURATION;
        }

        const remaining = blackoutEnd - nowMs;

        if (remaining <= PHASE_TOLERANCE_MS) {
          blackoutEnd = null;
          setCountdownSeconds(0);

          setPhase("WAITING_AZAN");
          return;
        }

        setCountdownSeconds(Math.ceil(remaining / 1000));
        return;
      }
    }
  };

  /* =======================
     CONTROLS
  ======================= */
  let timeoutId: number | undefined;

  /**
   * Schedules the next tick aligned to the real clock second boundary
   */
  const scheduleNextTick = () => {
    const now = Date.now();

    // Align to next exact second (e.g. 12:00:01.000)
    const delay = Math.max(1, 1000 - (now % 1000));

    timeoutId = window.setTimeout(() => {
      tick();
      scheduleNextTick();
    }, delay);
  };

  const startTimer = () => {
    stopTimer();
    tick(); // 👈 add this line (important)
    scheduleNextTick();
  };

  const stopTimer = () => {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
      timeoutId = undefined;
    }
  };

  const resetTimer = () => {
    stopTimer();
    iqamahEnd = null;
    postIqamahEnd = null;
    blackoutEnd = null;
    iqamahImageEnd = null;

    displayEnd = null;
    displayIndex = 0;
    posterCycleIndex = 0;

    setImageIndex(0);
    setCountdownSeconds(0);

    setPhase("WAITING_AZAN");
    scheduleNextTick();
  };

  const setPrayersWithDate = (p: Prayer[]) => {
    lastLoadedDate = getTodayString();
    setPrayers(p);
  };

  return {
    now,
    prayers,
    setPrayersWithDate,
    phase,
    countdownSeconds,
    imageIndex,
    posterIndex,
    filteredPrayers,
    nextPrayer,
    lastPrayer,
    startTimer,
    stopTimer,
    resetTimer,
    effectiveIqamahDuration,
  };
}
