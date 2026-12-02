import { createMemo, Show } from "solid-js";
import type { Accessor } from "solid-js";
import { getCountdownSettings } from "@/services/settings";

function Stat(props: { value: number; label: string; labelMs?: string }) {
  return (
    <div class="flex flex-col items-center justify-center bg-white/10 border border-white/20 rounded-2xl px-6 py-4 min-w-[14vw]">
      <div class="text-[24vh] leading-none font-bold text-white tabular-nums">
        {props.value}
      </div>
      <div class="flex flex-row items-baseline justify-center gap-2 text-[3vh] font-semibold uppercase tracking-wider mt-2">
        <span class="text-white/80">{props.label}</span>
        <Show when={props.labelMs}>
          <span class="text-white/30">/</span>
          <span class="text-white/50">{props.labelMs}</span>
        </Show>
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

  const daysRemaining = createMemo(() => {
    const target = targetDate();
    if (!target) return 0;

    const diff = Math.max(0, target.getTime() - props.now().getTime());
    if (diff === 0) return 0;

    return Math.max(1, Math.floor(diff / 86_400_000));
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

        <div class="flex flex-row justify-center mt-[6vh]">
          <Stat value={daysRemaining()} label="Days" labelMs="Hari" />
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
