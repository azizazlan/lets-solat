import type { CountdownSettings } from "@/types/settings";

const formatTargetDate = (dateStr: string) => {
  if (!dateStr) return "";

  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return "";

  return target.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

export default function CountdownTab(props: {
  value: CountdownSettings;
  onChange: (v: CountdownSettings) => void;
}) {
  const update = (patch: Partial<CountdownSettings>) => {
    props.onChange({
      ...props.value,
      ...patch,
    });
  };

  return (
    <div class="bg-white text-black">
      <div class="flex flex-col mt-[1vh] gap-5">
        <div class="flex flex-col justify-start">
          <div class="text-3xl text-black">Enable countdown</div>
          <button
            onClick={() => update({ isEnabled: !props.value.isEnabled })}
            class={`
              flex flex-row w-32 h-17 text-3xl justify-center items-center
              border-none cursor-pointer font-bold
              ${
                props.value.isEnabled
                  ? "bg-green-800 text-white"
                  : "bg-gray-300 text-black"
              }
            `}
          >
            {props.value.isEnabled ? "ON" : "OFF"}
          </button>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-3xl text-green-900">Title (English)</label>
          <input
            placeholder="Ramadan 1448 AH begins in"
            value={props.value.title}
            onInput={(e) => update({ title: e.currentTarget.value })}
            class="px-3 py-2 border text-3xl"
          />
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-3xl text-green-900">Title (Bahasa Melayu)</label>
          <input
            placeholder="Ramadan 1448H bermula dalam"
            value={props.value.titleMs}
            onInput={(e) => update({ titleMs: e.currentTarget.value })}
            class="px-3 py-2 border text-3xl"
          />
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-3xl text-green-900">Target date</label>
          <input
            type="date"
            value={props.value.targetDate}
            onInput={(e) => update({ targetDate: e.currentTarget.value })}
            class="h-12 px-3 py-2 border text-3xl"
          />
          {props.value.targetDate && (
            <div class="text-2xl text-gray-600">
              Expected start: {formatTargetDate(props.value.targetDate)}
            </div>
          )}
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-3xl text-green-900">Disclaimer</label>
          <textarea
            rows={4}
            placeholder="Dates follow the Umm al-Qura calendar of Saudi Arabia. The actual start is confirmed by the sighting of the crescent moon and may differ by a day."
            value={props.value.disclaimer}
            onInput={(e) => update({ disclaimer: e.currentTarget.value })}
            class="px-3 py-2 border text-2xl resize-y"
          />
        </div>
      </div>
    </div>
  );
}
