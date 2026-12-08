"use client";

import { useEffect } from "react";

const CLEAR_CART_LABEL = "تفريغ السلة";
const CANCEL_LABEL = "إلغاء";

function focusClearCartButton() {
  requestAnimationFrame(() => {
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button"));
    buttons.find((button) => button.textContent?.trim() === CLEAR_CART_LABEL)?.focus();
  });
}

export function DialogFocusBridge() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const button = (event.target as Element | null)?.closest<HTMLButtonElement>("button");
      if (button?.textContent?.trim() === CANCEL_LABEL && button.closest('[role="alertdialog"]')) {
        focusClearCartButton();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const confirmation = document.querySelector<HTMLElement>('[role="alertdialog"]');
      if (!confirmation) return;
      const cancelButton = Array.from(confirmation.querySelectorAll<HTMLButtonElement>("button"))
        .find((button) => button.textContent?.trim() === CANCEL_LABEL);
      if (!cancelButton) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancelButton.click();
    };

    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  return null;
}
