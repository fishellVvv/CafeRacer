import { basename, resolve } from "node:path";
import process from "node:process";

// Documented commands run at the repository root or either npm workspace.
// Avoid browser-oriented import.meta.url rewriting in jsdom/Vite transforms.
const cwd = process.cwd();
const root = ["frontend", "backend"].includes(basename(cwd)) ? resolve(cwd, "..") : cwd;
export const repoPath = (...parts) => resolve(root, ...parts);
