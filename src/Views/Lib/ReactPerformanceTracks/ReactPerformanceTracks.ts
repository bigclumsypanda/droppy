/**
 * Development `react-dom` logs a `performance.measure` per render when `console.timeStamp` exists; WebKit keeps them
 * unbounded, and a long session piled up ~7 GB. React checks once when `react-dom` loads, so this must run before it.
 */
export class ReactPerformanceTracks
{
  static disable(target: Pick<Console, "timeStamp">): void
  {
    Reflect.defineProperty(target, "timeStamp", { value: undefined, configurable: true, writable: true });
  }
}
