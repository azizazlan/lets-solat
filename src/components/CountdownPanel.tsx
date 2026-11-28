import { createMemo, Show } from "solid-js";
import type { Accessor } from "solid-js";
import { getCountdownSettings } from "@/services/settings";

const pad = (value: number) => value.toString().padStart(2, "0");

function Stat(props: { value: number; label: string }) {
  return (
    <div class="flex flex-col items-center justify-center bg-white/10 border border-white/20 rounded-2xl px-6 py-4 min-w-[14vw]">
      <div class="text-[15.73vh] leading-none font-bold text-white tabular-nums">
        {pad(props.value)}
      </div>
      <div class="text-[3vh] font-semibold text-white/80 uppercase tracking-wider mt-2">
        {props.label}
      </div>
    </div>
  );
}

export default function CountdownPanel(props: { now: Accessor<Date> }) {
  const settings = () => getCountdownSettings();

  const targetDate = createMemo(() => {
    const { targetDate } = settings();
    if (!targetDate) return undefined;

    const target = new Date(`${targetDate}T00:00:00`);
    return Number.isNaN(target.getTime()) ? undefined : target;
  });

  const remaining = createMemo(() => {
    const target = targetDate();
    if (!target) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    }

    const diff = Math.max(0, target.getTime() - props.now().getTime());
    const totalSeconds = Math.floor(diff / 1000);

    return {
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
    };
  });

  const subtitle = createMemo(() => {
    const target = targetDate();
    if (!target) return "";

    return target.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  });

  return (
    <div class="w-full h-full bg-[url('/logo2.png')] bg-repeat bg-[#1a472a] flex flex-col items-center justify-center px-[5vw] py-[5vh] text-center">
      <div class="flex flex-col items-center -translate-y-[8vh]">
        <Show when={settings().title}>
          <div class="text-[6vh] leading-tight font-bold text-white">
            {settings().title}
          </div>
        </Show>

        <Show when={settings().titleMs}>
          <div class="text-[4.5vh] leading-tight font-semibold text-white/70">
            {settings().titleMs}
          </div>
        </Show>

        <Show when={subtitle()}>
          <div class="text-[4vh] font-semibold text-yellow-300 mt-[2vh] leading-snug">
            <div>Expected start: {subtitle()}</div>
            <div class="text-[3vh] text-yellow-300/70">
              Jangkaan bermula: {subtitle()}
            </div>
          </div>
        </Show>

        <div class="flex flex-row flex-wrap justify-center gap-[2vw] mt-[6vh]">
          <Stat value={remaining().days} label="Days" />
          <Stat value={remaining().hours} label="Hrs" />
          <Stat value={remaining().minutes} label="Mins" />
          <Stat value={remaining().seconds} label="Secs" />
        </div>
      </div>

      <Show when={settings().disclaimer}>
        <div class="text-[2.25vh] leading-relaxed text-white/80 whitespace-pre-line w-[62vw] max-w-full mt-[6vh]">
          {settings().disclaimer}
        </div>
      </Show>
    </div>
  );
}
