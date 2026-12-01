import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { validDate } from "./weight.js";

export const ideaExtensions = [StarterKit.configure({ link: false })];
const schema = getSchema(ideaExtensions);

export function validateIdeas(value) {
  if (!Array.isArray(value)) throw new Error("Missing ideas.");
  const ids = new Set();
  return value.map(idea => {
    if (!idea || typeof idea !== "object" || typeof idea.id !== "string" || !idea.id.trim() || idea.id.length > 100 || ids.has(idea.id)) throw new Error("Invalid or duplicate idea ID.");
    ids.add(idea.id);
    if (!["prompt", "tracker"].includes(idea.type)) throw new Error("Invalid idea type.");
    if (typeof idea.title !== "string" || !idea.title.trim() || idea.title.length > 300) throw new Error("Idea title must be between 1 and 300 characters.");
    if (!validDate(idea.date) || typeof idea.completed !== "boolean") throw new Error("Invalid idea date or completion status.");
    let notes;
    try {
      if (!idea.notes || typeof idea.notes !== "object" || JSON.stringify(idea.notes).length > 100000) throw new Error("Invalid notes.");
      const document = schema.nodeFromJSON(idea.notes);
      if (document.type !== schema.topNodeType) throw new Error("Invalid document.");
      document.check();
      notes = document.toJSON();
    } catch {
      throw new Error("Invalid idea notes. Use supported formatting and keep notes under 100,000 characters.");
    }
    return { id: idea.id, type: idea.type, title: idea.title.trim(), date: idea.date, completed: idea.completed, notes };
  });
}
