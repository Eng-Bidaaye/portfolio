import { useEffect, useRef } from "react";

const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]";

/**
 * Keyboard behaviour for modal dialogs (WCAG 2.4.3): moves focus inside on open, keeps Tab inside
 * while open, and returns focus to the element that opened it on close. Put `data-autofocus` on the
 * element that should receive focus first; otherwise the first focusable element is used.
 *
 * Escape is handled on the dialog itself and stops there, so closing a dialog nested inside
 * another one (e.g. the media picker inside the editor) doesn't also close the outer one.
 */
export function useDialogFocus<T extends HTMLElement>(onEscape?: () => void) {
  const ref = useRef<T>(null);
  const escape = useRef(onEscape);
  useEffect(() => {
    escape.current = onEscape;
  });

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = () => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getAttribute("tabindex") !== "-1");

    (root.querySelector<HTMLElement>("[data-autofocus]") ?? focusable()[0])?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && escape.current) {
        e.stopPropagation();
        escape.current();
        return;
      }
      if (e.key !== "Tab" || e.defaultPrevented) return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !root.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !root.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    root.addEventListener("keydown", onKeyDown);
    return () => {
      root.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, []);

  return ref;
}
