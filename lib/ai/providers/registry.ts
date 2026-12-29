import "server-only";
import { anthropic } from "./anthropic";
import { gemini } from "./gemini";
import { openAICompatible } from "./openai-compatible";

export const adapters = {
  gemini,
  anthropic,
  openai: openAICompatible("https://api.openai.com/v1", "max_completion_tokens"),
  deepseek: openAICompatible("https://api.deepseek.com", "max_tokens"),
};
export type Usable = keyof typeof adapters;
export const priority: Usable[] = ["gemini", "openai", "anthropic", "deepseek"];
export const isUsable = (p: string): p is Usable => Object.hasOwn(adapters, p);
// Capability registry: only model families expected to support tool calling are offered.
export const toolCapable: Record<Usable, RegExp> = {
  gemini: /^gemini-(?!.*(image|tts|audio|live|embedding|robotics|computer))/,
  anthropic: /^claude-(?!.*(instant|haiku-audio))/,
  openai: /^(gpt-[4-9]|o[1-9])(?!.*(audio|realtime|image|tts|transcribe|search|instruct|codex|-pro))/,
  deepseek: /^deepseek-/,
};
const preferred: Record<Usable, RegExp> = { gemini: /^gemini-[\d.]+-flash$/, openai: /^gpt-[\d.]+-mini$/, anthropic: /^claude-(?:sonnet|opus)-/, deepseek: /chat|flash/ };
const version = (m: string) => Number.parseFloat(m.match(/\d+(\.\d+)?/)?.[0] ?? "0");

export function pickDefault(p: Usable, models: string[]) {
  if (p === "gemini" && models.includes("gemini-flash-latest")) return "gemini-flash-latest";
  const sorted = [...models].sort((a, b) => version(b) - version(a));
  return sorted.find((m) => preferred[p].test(m)) ?? sorted[0];
}
