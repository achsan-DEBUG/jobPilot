export function handleDraftNavigation(
  confirmLeave: () => boolean,
  leave: () => void,
  stay: () => void,
) {
  if (confirmLeave()) {
    leave();
    return;
  }
  stay();
}
