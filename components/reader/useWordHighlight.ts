"use client";

import { useEffect } from "react";
import { getActiveWord, subscribeActiveWord, type ActiveWord } from "@/context/AudioContext";

const ATTR = "data-reciting-word";

function apply(word: ActiveWord) {
  // Query fresh each time: mushaf pages mount/unmount while scrolling, and Book mode
  // can render the same word more than once.
  document.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR));
  if (!word) return;
  const selector = `[data-verse-key="${word.verseKey}"][data-word-pos="${word.position}"]`;
  document.querySelectorAll(selector).forEach((el) => el.setAttribute(ATTR, ""));
}

/**
 * Highlights the word currently being recited (from the reciter's word timing
 * segments) on mushaf word spans (`[data-verse-key][data-word-pos]`). Mounted once
 * by the reader shell. Subscribes to the audio word store directly, so word changes
 * touch only the DOM and never re-render the reader.
 */
export function useWordHighlight() {
  useEffect(() => {
    apply(getActiveWord());
    const unsubscribe = subscribeActiveWord(() => apply(getActiveWord()));
    return () => {
      unsubscribe();
      apply(null);
    };
  }, []);
}
