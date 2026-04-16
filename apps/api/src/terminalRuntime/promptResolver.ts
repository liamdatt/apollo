import { readFileSync } from "fs";
import { join } from "path";

export function resolvePrompt(
  template: string,
  vars: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}

export function loadAndResolvePrompt(
  promptsDir: string,
  templateName: string,
  vars: Record<string, string>
): string {
  const filePath = join(promptsDir, `${templateName}.md`);
  const template = readFileSync(filePath, "utf-8");
  return resolvePrompt(template, vars);
}
