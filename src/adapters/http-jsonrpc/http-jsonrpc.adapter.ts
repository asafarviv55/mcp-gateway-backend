import { Injectable, Logger } from '@nestjs/common';
import { McpAdapter } from '../mcp-adapter.interface';
import { Connection } from '../../entities/connection.entity';
import { ConnectionType } from '../../common/types/enums';
import { DiscoveryResult, ToolInvocationResult } from '../../common/types';

/**
 * HTTP JSON-RPC Adapter (Skeleton)
 *
 * This adapter would communicate with remote MCP servers via HTTP JSON-RPC 2.0.
 * Currently implemented as a placeholder for future development.
 */
@Injectable()
export class HttpJsonRpcAdapter implements McpAdapter {
  private readonly logger = new Logger(HttpJsonRpcAdapter.name);

  supports(connection: Connection): boolean {
    return connection.type === ConnectionType.HTTP_JSONRPC;
  }

  async discover(connection: Connection): Promise<DiscoveryResult> {
    this.logger.log(`Discovering tools from ${connection.baseUrl}`);

    // In a real implementation, this would:
    // 1. Make a JSON-RPC request to the server's discovery endpoint
    // 2. Parse the response to extract available tools and resources
    // 3. Return the normalized DiscoveryResult

    // Placeholder response
    return {
      tools: [],
      resources: [],
    };

    /* Example real implementation:
    const response = await this.rpcCall(connection, 'mcp.discover', {});
    return {
      tools: response.tools.map(t => ({
        name: t.name,
        description: t.description,
        schema: t.inputSchema,
        isSensitive: t.annotations?.sensitive ?? false,
      })),
      resources: response.resources.map(r => ({
        uri: r.uri,
        name: r.name,
        description: r.description,
        meta: r.metadata,
      })),
    };
    */
  }

  async invokeTool(
    connection: Connection,
    toolName: string,
    input: Record<string, any>,
  ): Promise<ToolInvocationResult> {
    this.logger.log(`Invoking tool ${toolName} on ${connection.baseUrl}`);

    // In a real implementation, this would:
    // 1. Make a JSON-RPC request to invoke the tool
    // 2. Handle the response/error
    // 3. Return the normalized result

    // Placeholder response
    return {
      success: false,
      error: 'HTTP JSON-RPC adapter not fully implemented',
    };

    /* Example real implementation:
    try {
      const response = await this.rpcCall(connection, 'mcp.invoke', {
        tool: toolName,
        arguments: input,
      });
      return {
        success: true,
        output: response.result,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
    */
  }

  async readResource(
    connection: Connection,
    uri: string,
  ): Promise<{ content: any; mimeType?: string }> {
    this.logger.log(`Reading resource ${uri} from ${connection.baseUrl}`);

    // Placeholder
    return { content: null };

    /* Example real implementation:
    const response = await this.rpcCall(connection, 'mcp.readResource', { uri });
    return {
      content: response.content,
      mimeType: response.mimeType,
    };
    */
  }

  /**
   * Make a JSON-RPC 2.0 call to the remote server
   */
  private async rpcCall(
    connection: Connection,
    method: string,
    params: Record<string, any>,
  ): Promise<any> {
    const requestId = Math.random().toString(36).substring(7);

    const body = {
      jsonrpc: '2.0',
      id: requestId,
      method,
      params,
    };

    // TODO: Implement actual HTTP call
    // - Add authentication headers from connection secrets
    // - Handle timeouts and retries
    // - Parse JSON-RPC response
    // - Throw on JSON-RPC errors

    this.logger.debug(`RPC Call: ${method}`, body);

    throw new Error('Not implemented');
  }
}
