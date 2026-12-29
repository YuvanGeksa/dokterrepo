export type ProviderId = "gemini" | "openai" | "anthropic" | "deepseek";
export type ToolSpec = { name: string; description: string; parameters?: Record<string, unknown> };
export type ToolCall = { id: string; name: string; arguments: Record<string, unknown> };
/** replay = the provider's raw assistant turn (keeps Gemini thought signatures, DeepSeek reasoning). */
export type AgentMessage = { role: "user" | "assistant" | "tool"; content: string; toolCallId?: string; toolName?: string; replay?: unknown };
export type ProviderRequest = { model: string; system?: string; messages: AgentMessage[]; tools?: ToolSpec[] };
export type ProviderResponse = { content: string; toolCalls: ToolCall[]; replay: unknown };
export interface AIProviderAdapter { listModels(key: string): Promise<string[]>; generate(req: ProviderRequest, key: string): Promise<ProviderResponse> }
