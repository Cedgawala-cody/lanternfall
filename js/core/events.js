/* events.js - minimal event bus shared by the engine and the interface. */
export class Bus {
  constructor() { this.map = new Map(); this.quiet = false; }
  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type).add(fn);
    return () => this.map.get(type).delete(fn);
  }
  emit(type, data) {
    if (this.quiet) return;           // offline catch-up runs silently
    const set = this.map.get(type);
    /* One listener that fails must not stop the others, and never the engine that is telling them. */
    if (set) for (const fn of set) try { fn(data); } catch (e) { console.error(`Event "${type}" failed`, e); }
  }
}
