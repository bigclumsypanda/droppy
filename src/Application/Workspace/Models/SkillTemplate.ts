export class SkillTemplate
{
  static slug(name: string): string
  {
    return name.trim().toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "").slice(0, 64);
  }

  static text(name: string, description: string): string
  {
    const quoted = JSON.stringify(description.replace(/\s+/gu, " ").trim());

    return `---\nname: ${name}\ndescription: ${quoted}\n---\n\n# ${name}\n\nWhat to do, step by step.\n`;
  }
}
