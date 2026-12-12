export const NOTIFICATIONS_CHANGED_EVENT = "vg:notifications-changed";

/** Tell the shell to refresh the unread badge (after read / read-all / broadcast). */
export function announceNotificationsChanged(): void {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}
