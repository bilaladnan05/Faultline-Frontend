let show;

export function showToast(message, type = "success") {
  show?.(message, type);
}

export function setToastHandler(handler) {
  show = handler;
}
