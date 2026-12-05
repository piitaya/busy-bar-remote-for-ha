type Handle = ReturnType<typeof setTimeout>;

export class Timers<Name extends string> {
  private readonly handles = new Map<Name, Handle>();
  private stopped = false;

  set(name: Name, ms: number, run: () => void): void {
    this.clear(name);
    if (this.stopped) return;
    this.handles.set(
      name,
      setTimeout(() => {
        this.handles.delete(name);
        run();
      }, ms),
    );
  }

  clear(name: Name): void {
    const handle = this.handles.get(name);
    if (handle === undefined) return;
    clearTimeout(handle);
    this.handles.delete(name);
  }

  has(name: Name): boolean {
    return this.handles.has(name);
  }

  stop(): void {
    this.stopped = true;
    this.handles.forEach((handle) => clearTimeout(handle));
    this.handles.clear();
  }
}
