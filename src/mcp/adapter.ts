import type { JsonSchema, Tool } from "../core/types.ts";
import { defineTool } from "../tools/registry.ts";
import type { McpClient } from "./client.ts";
import type { McpToolAnnotations, McpToolSchema } from "./types.ts";

const WRITE_TOKENS = new Set([
  "edit",
  "save",
  "destroy",
  "rm",
  "mv",
  "chmod",
  "delete",
  "drop",
  "write",
  "update",
  "create",
  "insert",
  "remove",
  "set",
  "exec",
  "truncate",
  "rename",
  "move",
  "patch",
  "append",
  "put",
  "post",
]);

function nameTokens(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((token) => token.toLowerCase());
}

export function isMcpToolReadOnly(name: string, annotations?: McpToolAnnotations): boolean {
  if (annotations?.readOnlyHint !== true) return false;
  if (annotations.destructiveHint === true) return false;
  return !nameTokens(name).some((token) => WRITE_TOKENS.has(token));
}

export function mcpToolToTool(serverName: string, mcpTool: McpToolSchema, client: McpClient): Tool {
  const toolName = `${serverName}__${mcpTool.name}`;
  const readOnly = isMcpToolReadOnly(mcpTool.name, mcpTool.annotations);

  const parameters: JsonSchema = {
    type: "object",
    properties: mcpTool.inputSchema?.properties ?? {},
    ...(mcpTool.inputSchema?.required ? { required: mcpTool.inputSchema.required } : {}),
  };

  return defineTool({
    name: toolName,
    description: mcpTool.description ?? `MCP tool ${mcpTool.name} from server ${serverName}`,
    readOnly,
    parameters,
    async execute(args) {
      return client.callTool(mcpTool.name, args);
    },
  });
}

export async function loadMcpTools(client: McpClient): Promise<Tool[]> {
  const schemas = await client.listTools();
  return schemas.map((schema) => mcpToolToTool(client.name, schema, client));
}
