/**
 * Selector list matching floating notifications, toasts, banners, and dice overlays
 * whose clicks / `×` dismissals MUST NEVER propagate to close underlying Radix Dialogs
 * (such as Handouts, Handbooks, or Character Sheets).
 */
export const ISOLATED_NOTIFICATION_SELECTOR = [
  "[data-isolated-notification='true']",
  "[data-sonner-toaster]",
  "[data-sonner-toast]",
  "[data-close-button]",
  "[data-radix-toast-viewport]",
  "[role='status']",
  "[role='alert']",
  "[role='alertdialog']",
].join(", ");

export function isIsolatedNotificationTarget(
  target: EventTarget | null | undefined,
): boolean {
  if (!target || typeof (target as Element).closest !== "function") {
    return false;
  }
  try {
    return Boolean((target as Element).closest(ISOLATED_NOTIFICATION_SELECTOR));
  } catch {
    return false;
  }
}
