

/** Arrow keys belong to focused controls (sliders, the colour wheel, tabs, inputs), not page turning. */
export function isControlTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return !!target.closest(
    'input, textarea, select, [contenteditable="true"], [role="slider"], [role="radio"], [role="tab"], [role="listbox"], [role="menu"], [role="dialog"]'
  );
}
