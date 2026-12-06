"use client";

import { createContext, useContext } from "react";
import { createPortal } from "react-dom";

/**
 * Focus mode on wide screens leaves empty columns either side of the page.
 * The shell exposes them as slots; a view portals its secondary UI (tajweed
 * key, page counter and notes) into them so the page itself gets the full height.
 * Both are null when there are no side columns.
 */
export type FocusSlots = { left: HTMLElement | null; right: HTMLElement | null };

export const FocusSlotsContext = createContext<FocusSlots>({ left: null, right: null });

export const useFocusSlots = () => useContext(FocusSlotsContext);

export function FocusSlot({ side, children }: { side: "left" | "right"; children: React.ReactNode }) {
  const el = useFocusSlots()[side];
  return el ? createPortal(children, el) : null;
}
