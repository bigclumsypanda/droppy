export class LinkHost
{
  static of(url: string): string
  {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  }
}
