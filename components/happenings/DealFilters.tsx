"use client";

import { Chip } from "@/components/ui";
import {
  WHAT_GROUP_LABEL,
  WHAT_GROUP_ORDER,
  WHO_GROUP_ORDER,
  type DealWhatGroup,
  type DealWhoGroup,
} from "@/lib/happenings/groups";

export interface DealFiltersProps {
  what: DealWhatGroup | null;
  who: DealWhoGroup | null;
  onWhatChange: (value: DealWhatGroup | null) => void;
  onWhoChange: (value: DealWhoGroup | null) => void;
  /** `bar`: two single-line rows that scroll sideways (phones, sticky). `panel`: chips wrap (desktop sidebar). */
  layout?: "bar" | "panel";
}

/** Chip wording for the Who row. Shorter than WHO_GROUP_LABEL (which describes a deal's audience: "Students", "EH residents"). */
export const WHO_CHIP_LABEL: Record<DealWhoGroup, string> = {
  students: "Student",
  under_26: "Under 26",
  residents: "EH postcode",
  over_60: "Over 60",
  families: "Families",
};

/** Who row order: student first (the wedge), then the other groups. */
const WHO_CHIP_ORDER: DealWhoGroup[] = ["students", "under_26", "residents", "over_60", "families"];

function ChipRow({
  label,
  layout,
  children,
}: {
  label: string;
  layout: "bar" | "panel";
  children: React.ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className={layout === "bar" ? "flex items-center gap-2" : "flex flex-col gap-2"}>
      <span className={`shrink-0 text-label-md font-semibold text-on-surface-variant ${layout === "bar" ? "w-9" : ""}`}>{label}</span>
      <div className={layout === "bar" ? "flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "flex flex-wrap gap-1.5"}>{children}</div>
    </div>
  );
}

/**
 * The /deals filters as two always-visible chip rows: Who (Everyone by
 * default) and What (All by default). Both are single-select; "Everyone" /
 * "All" are the `null` state, so the same value drives `?who=` / `?what=`.
 * The matching logic is lib/happenings/groups.ts's `matchesDealFilters`.
 */
export function DealFilters({ what, who, onWhatChange, onWhoChange, layout = "bar" }: DealFiltersProps) {
  return (
    <div className="flex flex-col gap-2">
      <ChipRow label="Who" layout={layout}>
        <Chip label="Everyone" selected={who === null} onClick={() => onWhoChange(null)} />
        {WHO_CHIP_ORDER.filter((g) => WHO_GROUP_ORDER.includes(g)).map((g) => (
          <Chip key={g} label={WHO_CHIP_LABEL[g]} selected={who === g} onClick={() => onWhoChange(g)} />
        ))}
      </ChipRow>
      <ChipRow label="What" layout={layout}>
        <Chip label="All" selected={what === null} onClick={() => onWhatChange(null)} />
        {WHAT_GROUP_ORDER.map((g) => (
          <Chip key={g} label={WHAT_GROUP_LABEL[g]} selected={what === g} onClick={() => onWhatChange(g)} />
        ))}
      </ChipRow>
    </div>
  );
}

export default DealFilters;
