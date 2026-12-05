export class Emitter<T> {
  private listeners = new Set<(e: T) => void>();
  on(fn: (e: T) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  emit(e: T) {
    this.listeners.forEach((fn) => fn(e));
  }
}
