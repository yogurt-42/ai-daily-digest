export function readConfigFlag(config, field, fallback = false) {
  const value = config?.[field];
  if (typeof value?.get === 'function') {
    try {
      const current = value.get();
      return current === undefined ? fallback : Boolean(current);
    } catch {
      return fallback;
    }
  }
  return value === undefined ? fallback : Boolean(value);
}

export function compactionEnabled(config) {
  return readConfigFlag(config, 'compactBeforeRun', false);
}
