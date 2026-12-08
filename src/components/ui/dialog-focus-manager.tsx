"use client";

import { useEffect } from "react";

const dialogSelector = '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]';
const focusableSelector = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function visibleFocusable(dialog: HTMLElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)).filter((element) => element.getClientRects().length > 0 && element.getAttribute("aria-hidden") !== "true");
}

function closeControl(dialog: HTMLElement) {
  return dialog.querySelector<HTMLElement>('[data-dialog-close], [aria-label^="إغلاق"], button');
}

export function DialogFocusManager() {
  useEffect(() => {
    let activeDialog: HTMLElement | null = null;
    const openers = new WeakMap<HTMLElement, HTMLElement>();
    const previousOverflow = document.body.style.overflow;

    function dialogs() {
      return Array.from(document.querySelectorAll<HTMLElement>(dialogSelector));
    }

    function activate(dialog: HTMLElement) {
      if (dialog === activeDialog) return;
      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (opener && !dialog.contains(opener)) openers.set(dialog, opener);
      activeDialog = dialog;
      document.body.style.overflow = "hidden";
      queueMicrotask(() => {
        const first = visibleFocusable(dialog)[0];
        if (first) first.focus();
        else {
          if (!dialog.hasAttribute("tabindex")) dialog.tabIndex = -1;
          dialog.focus();
        }
      });
    }

    function synchronize() {
      const current = dialogs();
      const top = current.at(-1) ?? null;
      if (top) {
        activate(top);
        return;
      }
      if (activeDialog) {
        const opener = openers.get(activeDialog);
        activeDialog = null;
        document.body.style.overflow = previousOverflow;
        if (opener?.isConnected) queueMicrotask(() => opener.focus());
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (!activeDialog || !activeDialog.isConnected) return;
      if (event.key === "Escape") {
        const control = closeControl(activeDialog);
        if (control) {
          event.preventDefault();
          control.click();
        }
        return;
      }
      if (event.key !== "Tab") return;
      const items = visibleFocusable(activeDialog);
      if (!items.length) {
        event.preventDefault();
        activeDialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    const observer = new MutationObserver(synchronize);
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("keydown", onKeyDown, true);
    synchronize();

    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return null;
}
