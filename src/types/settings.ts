//src/types/settings.ts

import type { AppEvent } from "./app-event";

export type IqamahSettings = {
  alfajr: number;
  dhuhr: number;
  alasr: number;
  maghrib: number;
  alisha: number;
};

export type PosterSettings = {
  isEnabled: boolean;
  imageUrls: string[];
};

export type CountdownSettings = {
  isEnabled: boolean;
  title: string;
  titleMs: string;
  targetDate: string;
  disclaimer: string;
};

export type AppSettings = {
  iqamah: IqamahSettings;
  poster: PosterSettings;
  countdown: CountdownSettings;
  appEvents: AppEvent[];
};

export type TabKey =
  | "iqamah"
  | "events"
  | "poster"
  | "countdown"
  | "prayer-times";
