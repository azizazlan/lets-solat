import { createMemo, Show } from "solid-js";
import type { Accessor } from "solid-js";
import { getCountdownSettings } from "@/services/settings";
import type { Prayer } from "@/types/prayers";
import { formatHMS } from "@/utils/time";

function Stat(props: { value: number; label: string; labelMs?: string }) {
  return (
    <div class="flex flex-col items-center justify-center px-6 py-4 min-w-[14vw]">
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

export default function CountdownPanel(props: {
  now: Accessor<Date>;
  countdownSeconds?: Accessor<number>;
  nextPrayer?: Accessor<Prayer | undefined>;
}) {
  const settings = () => getCountdownSettings();

  const prayerCountdown = createMemo(() => {
    if (!props.countdownSeconds) return "";
    return formatHMS(props.countdownSeconds() * 1000);
  });

  const isPrayerUrgent = createMemo(
    () => (props.countdownSeconds?.() ?? 0) < 180,
  );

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

      <div class="flex flex-row items-center justify-center gap-[3vw] mt-[6vh] w-full">
        <Show when={settings().disclaimer}>
          <div class="text-[2.25vh] leading-relaxed text-white/80 whitespace-pre-line w-[62vw] max-w-full">
            {settings().disclaimer}
          </div>
        </Show>

        <Show when={props.countdownSeconds && props.nextPrayer?.()}>
          <div class="flex flex-col items-center text-center px-6 py-4 min-w-[16vw]">
            <div class="text-[2.25vh] font-semibold uppercase tracking-wider text-white/70">
              {props.nextPrayer?.()?.en}
            </div>
            <div
              class={`text-[5vh] leading-none font-bold tabular-nums mt-1 ${
                isPrayerUrgent() ? "text-red-400" : "text-white/60"
              }`}
            >
              {prayerCountdown()}
            </div>
          </div>
        </Show>
      </div>
    </div>
  );
}
