"use client";
import { useSavedTrips } from "@/lib/saved";
import { track } from "@/lib/track";
import { Icon } from "./Icon";

/** 旅ショートの右下の「保存」。下の「まるごとコピー」と同じ保存先(マイ旅)で、押した状態も同じになる */
export function SaveTripButton({ videoId }: { videoId: string }) {
  const { has, toggle } = useSavedTrips();
  const saved = has(videoId);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "マイ旅から外す" : "マイ旅に保存"}
      title={saved ? "マイ旅から外す" : "マイ旅に保存"}
      onClick={() => {
        if (!saved) track("copy_trip", { trip: videoId, from: "short_rail" });
        toggle(videoId);
      }}
      className={`grid h-11 w-11 place-items-center rounded-full ring-1 ${saved ? "bg-shu-soft text-shu ring-shu" : "bg-white text-ink ring-line"}`}
    >
      <Icon name="bookmark" fill={saved} className="h-5 w-5" />
    </button>
  );
}
