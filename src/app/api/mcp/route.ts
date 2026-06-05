import { NextRequest } from 'next/server';
import { createApiRequestContext, respondJson } from '@/lib/observability';
import { explainMcpAppActions, getMcpAppFunction, listMcpAppFunctions } from '@/lib/mcp-tools';

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: unknown;
};

function jsonRpcResult(id: JsonRpcRequest['id'], result: unknown) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    result,
  };
}

function jsonRpcError(id: JsonRpcRequest['id'], code: number, message: string) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: { code, message },
  };
}

function getToolDefinitions() {
  return [
    {
      name: 'petlacalli.list_app_functions',
      description: 'List all production-relevant Petlacalli app functions, surfaces, routes and release gates.',
      inputSchema: {
        type: 'object',
        properties: {
          surface: {
            type: 'string',
            enum: ['api', 'ui', 'extension', 'pwa', 'release'],
            description: 'Optional function surface filter.',
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'petlacalli.explain_available_actions',
      description: 'Explain all available Petlacalli MCP actions in an operator-friendly guide.',
      inputSchema: {
        type: 'object',
        properties: {
          format: {
            type: 'string',
            enum: ['markdown', 'json'],
            description: 'Response format for the guide. Defaults to markdown.',
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'petlacalli.describe_app_function',
      description: 'Describe one Petlacalli app function by its stable function name.',
      inputSchema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Stable function name returned by petlacalli.list_app_functions.',
          },
        },
        required: ['name'],
        additionalProperties: false,
      },
    },
  ];
}

function isSurface(value: unknown): value is 'api' | 'ui' | 'extension' | 'pwa' | 'release' {
  return value === 'api' || value === 'ui' || value === 'extension' || value === 'pwa' || value === 'release';
}

function toolContent(payload: unknown) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function callTool(name: string | undefined, args: Record<string, unknown>) {
  if (name === 'petlacalli.list_app_functions') {
    const surface = args.surface;
    const functions = listMcpAppFunctions().filter((item) => !isSurface(surface) || item.surface === surface);
    return toolContent({ functions });
  }

  if (name === 'petlacalli.explain_available_actions') {
    if (args.format === 'json') {
      return toolContent(explainMcpAppActions('json'));
    }
    return { content: [{ type: 'text', text: explainMcpAppActions('markdown') }] };
  }

  if (name === 'petlacalli.describe_app_function') {
    const functionName = typeof args.name === 'string' ? args.name : '';
    const appFunction = getMcpAppFunction(functionName);
    if (!appFunction) {
      return {
        isError: true,
        ...toolContent({ error: `Unknown Petlacalli function: ${functionName}` }),
      };
    }
    return toolContent({ function: appFunction });
  }

  return {
    isError: true,
    ...toolContent({ error: `Unknown tool: ${name || 'missing tool name'}` }),
  };
}

export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/mcp');
  return respondJson(ctx, {
    success: true,
    data: {
      protocol: 'mcp-json-rpc',
      protocolVersion: '2024-11-05',
      serverInfo: { name: 'petlacalli', version: '0.2.0-rc.1' },
      tools: getToolDefinitions(),
      functions: listMcpAppFunctions(),
      actionsGuide: explainMcpAppActions('markdown'),
    },
  });
}

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/mcp');
  const message = (await request.json().catch(() => ({}))) as JsonRpcRequest;
  const id = message.id ?? null;

  if (message.method === 'initialize') {
    return respondJson(ctx, jsonRpcResult(id, {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'petlacalli', version: '0.2.0-rc.1' },
    }));
  }

  if (message.method === 'tools/list') {
    return respondJson(ctx, jsonRpcResult(id, { tools: getToolDefinitions() }));
  }

  if (message.method === 'tools/call') {
    const params = (message.params || {}) as { name?: string; arguments?: Record<string, unknown> };
    return respondJson(ctx, jsonRpcResult(id, callTool(params.name, params.arguments || {})));
  }

  return respondJson(ctx, jsonRpcError(id, -32601, `Unsupported MCP method: ${message.method || 'missing method'}`), {
    status: 400,
  });
}
