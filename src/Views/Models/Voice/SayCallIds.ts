/**
 * A provider may stream a call's first parts before its id or never send ids: a call streamed without an id gets a
 * name of its own, and the id that comes next takes that name. Otherwise words heard under no id would be heard again
 * from the first word under the id.
 */
export class SayCallIds
{
  private readonly aliases = new Map<string, string>();
  private readonly seen = new Set<string>();
  /** Oldest first. */
  private readonly written: string[] = [];
  private current: string | null = null;
  private count = 0;

  /** `complete` once its arguments are whole, `runs` when it is run. */
  of(id: string, event: { readonly complete: boolean; readonly runs: boolean }): string
  {
    if (id.length > 0) {
      return this.named(id);
    }

    if (event.runs) {
      return this.written.shift() ?? this.current ?? this.unnamed();
    }

    const name = this.current ?? this.unnamed();

    this.current = name;

    if (event.complete) {
      this.written.push(name);
      this.current = null;
    }

    return name;
  }

  clear(): void
  {
    this.aliases.clear();
    this.seen.clear();
    this.written.length = 0;
    this.current = null;
  }

  private named(id: string): string
  {
    const alias = this.aliases.get(id);

    if (alias !== undefined) {
      return alias;
    }

    // An id seen for the first time while a call was being written without one is that call's.
    if (!this.seen.has(id) && this.current !== null) {
      this.aliases.set(id, this.current);
      this.seen.add(id);
      const name = this.current;

      this.current = null;

      return name;
    }

    this.seen.add(id);

    return id;
  }

  private unnamed(): string
  {
    this.count += 1;

    return `unnamed-${this.count}`;
  }
}
