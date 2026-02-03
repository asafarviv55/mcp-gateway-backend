import { Connection } from '../entities/connection.entity';
import { DiscoveryResult, ToolInvocationResult } from '../common/types';

export interface McpAdapter {
  /**
   * Discover tools and resources from the MCP server
   */
  discover(connection: Connection): Promise<DiscoveryResult>;

  /**
   * Invoke a tool on the MCP server
   */
  invokeTool(
    connection: Connection,
    toolName: string,
    input: Record<string, any>,
  ): Promise<ToolInvocationResult>;

  /**
   * Read a resource from the MCP server (optional)
   */
  readResource?(
    connection: Connection,
    uri: string,
  ): Promise<{ content: any; mimeType?: string }>;

  /**
   * Check if the adapter supports a specific connection type
   */
  supports(connection: Connection): boolean;
}

export const MCP_ADAPTER = 'MCP_ADAPTER';
