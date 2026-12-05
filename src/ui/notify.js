/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Browser notifications for due doses. Best-effort: they only fire while the
// app is open, and the browser or device may delay or block them.

/** @returns {'unsupported'|'default'|'granted'|'denied'} */
export function notificationStatus() {
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

/**
 * Asks for permission. Call this straight from a click: browsers only show the
 * prompt in response to a user gesture.
 * @returns {Promise<'unsupported'|'default'|'granted'|'denied'>}
 */
export async function requestNotifications() {
  if (typeof Notification === "undefined") return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return notificationStatus();
  }
}

/** @param {string} title @param {string} body @param {string} tag */
export function showReminder(title, body, tag) {
  if (notificationStatus() !== "granted") return;
  try {
    new Notification(title, { body, tag, icon: "icon.svg" });
  } catch {
    // Some browsers only allow notifications through a service worker; the in-app message still shows.
  }
}
