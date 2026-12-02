/**
 * Formulas a model wrote into JSON with single backslashes: `\frac` arrives as a form feed and "rac", `\times` as a
 * tab and "imes", `\nu` as a line break and "u". Only inside `$…$` are they put back; outside, a line break is a line
 * break.
 */
export class LatexEscapes
{
  private static readonly COMMANDS: readonly (readonly [string, string, RegExp])[] = [
    ["\f", "\\f", /^[a-z]/u],
    ["\b", "\\b", /^[a-z]/u],
    ["\t", "\\t", /^(?:imes|heta|au|an|ext|frac|o\b|op|ilde|riangle|extbf|extit)/u],
    ["\r", "\\r", /^(?:ho|ight|angle|floor|ceil|m\b)/u],
    ["\n", "\\n", /^(?:u\b|eq|e\b|eg|abla|ot|i\b|mid|leq|geq|ewline|exists)/u],
  ];

  static repair(text: string): string
  {
    if (!/[\f\b\t\r\n]/u.test(text) || !text.includes("$")) {
      return text;
    }

    return text.replace(/\$\$[\s\S]+?\$\$|\$[^$]+\$/gu, (formula) => LatexEscapes.repairFormula(formula));
  }

  private static repairFormula(formula: string): string
  {
    let result = "";

    for (let index = 0; index < formula.length; index += 1) {
      const character = formula[index]!;
      const command = LatexEscapes.COMMANDS.find(([made, , rest]) => made === character && rest.test(formula.slice(index + 1)));

      result += command === undefined ? character : command[1];
    }

    return result;
  }
}
