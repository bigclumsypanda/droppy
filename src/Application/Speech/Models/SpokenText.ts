/**
 * Markdown marks, links, code and emoji are dropped or reduced to their words, so a voice never spells out asterisks
 * or a URL.
 */
export class SpokenText
{
  static clean(text: string): string
  {
    return text
      .replace(/```[\s\S]*?```/gu, " ")
      .replace(/`([^`]*)`/gu, "$1")
      .replace(/!\[([^\]]*)\]\([^)]*\)/gu, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1")
      .replace(/https?:\/\/\S+/gu, " ")
      .replace(/^\s{0,3}(?:#{1,6}|[-*+]|\d+[.)])\s+/gmu, "")
      .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/gu, "$1")
      .replace(/\p{Extended_Pictographic}/gu, "")
      .replace(/\s+/gu, " ")
      .trim();
  }

  /** Mostly Cyrillic is Russian (Ukrainian with letters only Ukrainian has and none only Russian has); else English. */
  static language(text: string): string
  {
    const cyrillic = text.match(/\p{Script=Cyrillic}/gu)?.length ?? 0;
    const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;

    if (cyrillic === 0 || cyrillic < latin) {
      return "en";
    }

    const ukrainian = /[іїєґ]/iu.test(text) && !/[ыэъё]/iu.test(text);

    return ukrainian ? "uk" : "ru";
  }
}
