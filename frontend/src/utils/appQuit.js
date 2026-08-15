export const APP_REQUEST_QUIT_EVENT = 'app-request-quit'

export function requestAppQuit() {
  window.dispatchEvent(new CustomEvent(APP_REQUEST_QUIT_EVENT))
}
