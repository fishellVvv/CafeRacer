export function switchAuth(event, onSwitch, target) {
  if (!onSwitch || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onSwitch(target);
}
