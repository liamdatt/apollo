import { readFileSync, writeFileSync } from "fs";

export interface TodoItem {
  index: number; // 0-based position among todo items only
  content: string; // text after the checkbox
  done: boolean;
  lineNumber: number; // 1-based line in file
}

export interface TodoParseResult {
  items: TodoItem[];
  raw: string;
  totalCount: number;
  doneCount: number;
  pendingCount: number;
}

const CHECKBOX_DONE_RE = /^- \[x\] (.+)$/i;
const CHECKBOX_PENDING_RE = /^- \[ \] (.+)$/;

export function parseTodoContent(content: string): TodoParseResult {
  const lines = content.split("\n");
  const items: TodoItem[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const doneMatch = CHECKBOX_DONE_RE.exec(line);
    const pendingMatch = CHECKBOX_PENDING_RE.exec(line);

    if (doneMatch) {
      items.push({
        index: items.length,
        content: doneMatch[1],
        done: true,
        lineNumber: i + 1,
      });
    } else if (pendingMatch) {
      items.push({
        index: items.length,
        content: pendingMatch[1],
        done: false,
        lineNumber: i + 1,
      });
    }
  }

  const doneCount = items.filter((i) => i.done).length;
  const pendingCount = items.length - doneCount;

  return {
    items,
    raw: content,
    totalCount: items.length,
    doneCount,
    pendingCount,
  };
}

export function parseTodoFile(filePath: string): TodoParseResult {
  const content = readFileSync(filePath, "utf-8");
  return parseTodoContent(content);
}

export function writeTodoFile(filePath: string, items: TodoItem[], raw: string): void {
  const lines = raw.split("\n");

  // Build a map from lineNumber (1-based) to updated TodoItem
  const itemByLine = new Map<number, TodoItem>();
  for (const item of items) {
    itemByLine.set(item.lineNumber, item);
  }

  const newLines = lines.map((line, i) => {
    const lineNum = i + 1;
    const item = itemByLine.get(lineNum);
    if (item !== undefined) {
      const checkbox = item.done ? "[x]" : "[ ]";
      return `- ${checkbox} ${item.content}`;
    }
    return line;
  });

  writeFileSync(filePath, newLines.join("\n"), "utf-8");
}

export function toggleTodoItem(filePath: string, itemIndex: number): TodoItem {
  const result = parseTodoFile(filePath);
  const item = result.items[itemIndex];
  if (!item) {
    throw new Error(`No todo item at index ${itemIndex}`);
  }

  const updatedItem = { ...item, done: !item.done };
  const updatedItems = result.items.map((it) =>
    it.index === itemIndex ? updatedItem : it
  );

  writeTodoFile(filePath, updatedItems, result.raw);
  return updatedItem;
}

export function addTodoItem(filePath: string, content: string): TodoItem {
  const result = parseTodoFile(filePath);
  const raw = result.raw;

  // Append new item — add trailing newline if file doesn't end with one
  const separator = raw.endsWith("\n") ? "" : "\n";
  const newLine = `- [ ] ${content}`;
  const newRaw = raw + separator + newLine + "\n";

  writeFileSync(filePath, newRaw, "utf-8");

  // Re-parse to get the correct lineNumber
  const newResult = parseTodoContent(newRaw);
  const newItem = newResult.items[newResult.items.length - 1];
  if (!newItem) {
    throw new Error("Failed to add todo item");
  }
  return newItem;
}

export function editTodoItem(
  filePath: string,
  itemIndex: number,
  newContent: string
): TodoItem {
  const result = parseTodoFile(filePath);
  const item = result.items[itemIndex];
  if (!item) {
    throw new Error(`No todo item at index ${itemIndex}`);
  }

  const updatedItem = { ...item, content: newContent };
  const updatedItems = result.items.map((it) =>
    it.index === itemIndex ? updatedItem : it
  );

  writeTodoFile(filePath, updatedItems, result.raw);
  return updatedItem;
}

export function deleteTodoItem(filePath: string, itemIndex: number): void {
  const result = parseTodoFile(filePath);
  const item = result.items[itemIndex];
  if (!item) {
    throw new Error(`No todo item at index ${itemIndex}`);
  }

  const lines = result.raw.split("\n");
  // Remove the line at item.lineNumber (1-based)
  lines.splice(item.lineNumber - 1, 1);
  writeFileSync(filePath, lines.join("\n"), "utf-8");
}
