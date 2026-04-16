import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { writeFileSync, mkdirSync, rmSync, existsSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { resolvePrompt, loadAndResolvePrompt } from "../promptResolver.js";

const TMP = join(tmpdir(), "apollo-prompt-tests-" + process.pid);

function tmpDir(): string {
  return TMP;
}

function writeTemplate(name: string, content: string): void {
  writeFileSync(join(TMP, `${name}.md`), content, "utf-8");
}

beforeEach(() => {
  mkdirSync(TMP, { recursive: true });
});

afterEach(() => {
  if (existsSync(TMP)) {
    rmSync(TMP, { recursive: true, force: true });
  }
});

// --- resolvePrompt ---

describe("resolvePrompt", () => {
  it("replaces known variables", () => {
    const result = resolvePrompt("Hello {{name}}!", { name: "World" });
    expect(result).toBe("Hello World!");
  });

  it("replaces multiple occurrences of the same variable", () => {
    const result = resolvePrompt("{{x}} and {{x}}", { x: "foo" });
    expect(result).toBe("foo and foo");
  });

  it("replaces multiple distinct variables", () => {
    const result = resolvePrompt(
      "Mission: {{mission}}, Astronaut: {{astronaut}}",
      { mission: "Alpha", astronaut: "ast-001" }
    );
    expect(result).toBe("Mission: Alpha, Astronaut: ast-001");
  });

  it("leaves unknown variables as-is", () => {
    const result = resolvePrompt("Hello {{unknown}}!", { name: "World" });
    expect(result).toBe("Hello {{unknown}}!");
  });

  it("handles a mix of known and unknown variables", () => {
    const result = resolvePrompt("{{known}} and {{unknown}}", { known: "yes" });
    expect(result).toBe("yes and {{unknown}}");
  });

  it("handles empty vars object — all variables left as-is", () => {
    const result = resolvePrompt("{{a}} {{b}}", {});
    expect(result).toBe("{{a}} {{b}}");
  });

  it("handles template with no variables", () => {
    const result = resolvePrompt("No variables here.", { foo: "bar" });
    expect(result).toBe("No variables here.");
  });

  it("handles empty template string", () => {
    const result = resolvePrompt("", { foo: "bar" });
    expect(result).toBe("");
  });

  it("does not replace variables with non-word characters in name", () => {
    // {{my-var}} should not match because \w+ doesn't include hyphens
    const result = resolvePrompt("{{my-var}}", { "my-var": "value" });
    expect(result).toBe("{{my-var}}");
  });
});

// --- loadAndResolvePrompt ---

describe("loadAndResolvePrompt", () => {
  it("loads a template file and resolves variables", () => {
    writeTemplate("greeting", "Hello {{name}}, welcome to {{place}}!");

    const result = loadAndResolvePrompt(tmpDir(), "greeting", {
      name: "Claude",
      place: "Apollo",
    });

    expect(result).toBe("Hello Claude, welcome to Apollo!");
  });

  it("leaves unknown variables as-is in loaded templates", () => {
    writeTemplate("partial", "Known: {{known}}, Unknown: {{unknown}}");

    const result = loadAndResolvePrompt(tmpDir(), "partial", { known: "yes" });
    expect(result).toBe("Known: yes, Unknown: {{unknown}}");
  });

  it("handles a template file with no variables", () => {
    writeTemplate("static", "This is static content.");

    const result = loadAndResolvePrompt(tmpDir(), "static", {});
    expect(result).toBe("This is static content.");
  });

  it("throws when the template file does not exist", () => {
    expect(() =>
      loadAndResolvePrompt(tmpDir(), "nonexistent", {})
    ).toThrow();
  });
});
