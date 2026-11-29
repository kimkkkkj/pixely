export function initials(name = '') {
  return name.trim().slice(0, 1).toUpperCase() || '?';
}
