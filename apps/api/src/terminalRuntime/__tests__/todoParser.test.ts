import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { writeFileSync, readFileSync, mkdirSync, rmSync, existsSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import {
  parseTodoContent,
  parseTodoFile,
  toggleTodoItem,
  addTodoItem,
  editTodoItem,
  deleteTodoItem,
} from "../todoParser.js";

// Helpers
const TMP = join(tmpdir(), "apollo-todo-tests-" + process.pid);

function tmpFile(name: string): string {
  return join(TMP, name);
}

function write(name: string, content: string): string {
  const path = tmpFile(name);
  writeFileSync(path, content, "utf-8");
  return path;
}

beforeEach(() => {
  mkdirSync(TMP, { recursive: true });
});

afterEach(() => {
  if (existsSync(TMP)) {
    rmSync(TMP, { recursive: true, force: true });
  }
});

// --- parseTodoContent ---

describe("parseTodoContent", () => {
  it("returns empty items for an empty file", () => {
    const result = parseTodoContent("");
    expect(result.items).toHaveLength(0);
    expect(result.totalCount).toBe(0);
    expect(result.doneCount).toBe(0);
    expect(result.pendingCount).toBe(0);
  });

  it("returns empty items when there are no checkboxes", () => {
    const content = "# My Header\n\nSome prose here.\n\nAnother line.";
    const result = parseTodoContent(content);
    expect(result.items).toHaveLength(0);
    expect(result.raw).toBe(content);
  });

  it("parses a mix of done and pending items with correct fields", () => {
    const content = [
      "# Flight Plan",
      "",
      "- [ ] Set up JWT middleware",
      "- [x] Define user schema",
      "- [ ] Add refresh token rotation",
    ].join("\n");

    const result = parseTodoContent(content);

    expect(result.totalCount).toBe(3);
    expect(result.doneCount).toBe(1);
    expect(result.pendingCount).toBe(2);

    expect(result.items[0]).toEqual({
      index: 0,
      content: "Set up JWT middleware",
      done: false,
      lineNumber: 3,
    });

    expect(result.items[1]).toEqual({
      index: 1,
      content: "Define user schema",
      done: true,
      lineNumber: 4,
    });

    expect(result.items[2]).toEqual({
      index: 2,
      content: "Add refresh token rotation",
      done: false,
      lineNumber: 5,
    });
  });

  it("assigns 0-based indices to todo items regardless of line position", () => {
    const content = "# Title\n\n- [ ] First\n\n- [ ] Second\n\n- [x] Third";
    const result = parseTodoContent(content);
    expect(result.items.map((i) => i.index)).toEqual([0, 1, 2]);
    expect(result.items.map((i) => i.lineNumber)).toEqual([3, 5, 7]);
  });

  it("preserves raw content exactly", () => {
    const content = "# Header\n- [ ] Item\n- [x] Done item\n";
    const result = parseTodoContent(content);
    expect(result.raw).toBe(content);
  });
});

// --- parseTodoFile ---

describe("parseTodoFile", () => {
  it("reads and parses a file correctly", () => {
    const content = "# Plan\n\n- [ ] Do something\n- [x] Already done\n";
    const path = write("todo.md", content);
    const result = parseTodoFile(path);
    expect(result.totalCount).toBe(2);
    expect(result.items[0].content).toBe("Do something");
    expect(result.items[1].done).toBe(true);
  });
});

// --- toggleTodoItem ---

describe("toggleTodoItem", () => {
  it("marks a pending item as done", () => {
    const path = write(
      "toggle.md",
      "# Plan\n\n- [ ] Set up JWT\n- [x] Define schema\n"
    );

    const toggled = toggleTodoItem(path, 0);
    expect(toggled.done).toBe(true);
    expect(toggled.content).toBe("Set up JWT");

    const result = parseTodoFile(path);
    expect(result.items[0].done).toBe(true);
  });

  it("marks a done item as pending", () => {
    const path = write("toggle2.md", "- [x] Define schema\n");

    const toggled = toggleTodoItem(path, 0);
    expect(toggled.done).toBe(false);

    const result = parseTodoFile(path);
    expect(result.items[0].done).toBe(false);
  });

  it("preserves non-checkbox lines when toggling", () => {
    const content = "# Flight Plan\n\n- [ ] Task one\n- [x] Task two\n\n<!-- note -->\n";
    const path = write("toggle3.md", content);

    toggleTodoItem(path, 0);

    const written = readFileSync(path, "utf-8");

    // Header, blank line, and comment must still be present
    expect(written).toContain("# Flight Plan");
    expect(written).toContain("<!-- note -->");
    // Toggled item
    expect(written).toContain("- [x] Task one");
    // Untouched item
    expect(written).toContain("- [x] Task two");
  });

  it("throws for out-of-range index", () => {
    const path = write("toggle4.md", "- [ ] Only item\n");
    expect(() => toggleTodoItem(path, 5)).toThrow();
  });
});

// --- addTodoItem ---

describe("addTodoItem", () => {
  it("appends a new pending item to the file", () => {
    const path = write("add.md", "# Plan\n\n- [ ] Existing item\n");

    const added = addTodoItem(path, "New task");
    expect(added.content).toBe("New task");
    expect(added.done).toBe(false);
    expect(added.index).toBe(1);

    const result = parseTodoFile(path);
    expect(result.totalCount).toBe(2);
    expect(result.items[1].content).toBe("New task");
  });

  it("preserves existing content when appending", () => {
    const path = write("add2.md", "# Header\n\n- [x] Done item\n");

    addTodoItem(path, "Another task");

    const result = parseTodoFile(path);
    expect(result.items[0].content).toBe("Done item");
    expect(result.items[0].done).toBe(true);
    expect(result.items[1].content).toBe("Another task");
  });

  it("works on an empty file", () => {
    const path = write("add3.md", "");
    const added = addTodoItem(path, "First task");
    expect(added.content).toBe("First task");
    expect(added.index).toBe(0);
  });
});

// --- editTodoItem ---

describe("editTodoItem", () => {
  it("updates the content of an item", () => {
    const path = write("edit.md", "- [ ] Old content\n- [x] Second\n");

    const edited = editTodoItem(path, 0, "New content");
    expect(edited.content).toBe("New content");
    expect(edited.done).toBe(false);

    const result = parseTodoFile(path);
    expect(result.items[0].content).toBe("New content");
  });

  it("preserves the done state when editing", () => {
    const path = write("edit2.md", "- [x] Old done item\n");

    const edited = editTodoItem(path, 0, "Updated done item");
    expect(edited.done).toBe(true);
    expect(edited.content).toBe("Updated done item");
  });

  it("preserves non-checkbox lines when editing", () => {
    const content = "# Title\n\n- [ ] Item to edit\n\n> Some note\n";
    const path = write("edit3.md", content);

    editTodoItem(path, 0, "Edited item");

    const written = readFileSync(path, "utf-8");
    expect(written).toContain("# Title");
    expect(written).toContain("> Some note");
    expect(written).toContain("- [ ] Edited item");
  });

  it("throws for out-of-range index", () => {
    const path = write("edit4.md", "- [ ] Only item\n");
    expect(() => editTodoItem(path, 99, "x")).toThrow();
  });
});

// --- deleteTodoItem ---

describe("deleteTodoItem", () => {
  it("removes the targeted item line", () => {
    const path = write("delete.md", "- [ ] First\n- [x] Second\n- [ ] Third\n");

    deleteTodoItem(path, 1); // remove "Second"

    const result = parseTodoFile(path);
    expect(result.totalCount).toBe(2);
    expect(result.items[0].content).toBe("First");
    expect(result.items[1].content).toBe("Third");
  });

  it("renumbers remaining items after deletion", () => {
    const path = write("delete2.md", "- [ ] A\n- [ ] B\n- [ ] C\n");

    deleteTodoItem(path, 0);

    const result = parseTodoFile(path);
    expect(result.items[0].index).toBe(0);
    expect(result.items[0].content).toBe("B");
    expect(result.items[1].index).toBe(1);
    expect(result.items[1].content).toBe("C");
  });

  it("preserves non-checkbox lines when deleting", () => {
    const content = "# Header\n\n- [ ] Remove me\n- [ ] Keep me\n\n---\n";
    const path = write("delete3.md", content);

    deleteTodoItem(path, 0);

    const written = readFileSync(path, "utf-8");
    expect(written).toContain("# Header");
    expect(written).toContain("---");
    expect(written).not.toContain("Remove me");
    expect(written).toContain("Keep me");
  });

  it("throws for out-of-range index", () => {
    const path = write("delete4.md", "- [ ] Only item\n");
    expect(() => deleteTodoItem(path, 5)).toThrow();
  });
});
