import { Injectable, NotFoundException } from '@nestjs/common';
import { Connection } from '../entities/connection.entity';
import { DiscoveryResult, ToolInvocationResult } from '../common/types';
import { McpAdapter } from './mcp-adapter.interface';
import { DemoLocalAdapter } from './demo-local/demo-local.adapter';
import { HttpJsonRpcAdapter } from './http-jsonrpc/http-jsonrpc.adapter';

@Injectable()
export class AdapterService {
  private adapters: McpAdapter[];

  constructor(
    private demoLocalAdapter: DemoLocalAdapter,
    private httpJsonRpcAdapter: HttpJsonRpcAdapter,
  ) {
    this.adapters = [this.demoLocalAdapter, this.httpJsonRpcAdapter];
  }

  private getAdapter(connection: Connection): McpAdapter {
    const adapter = this.adapters.find((a) => a.supports(connection));

    if (!adapter) {
      throw new NotFoundException(
        `No adapter found for connection type: ${connection.type}`,
      );
    }

    return adapter;
  }

  async discover(connection: Connection): Promise<DiscoveryResult> {
    const adapter = this.getAdapter(connection);
    return adapter.discover(connection);
  }

  async invokeTool(
    connection: Connection,
    toolName: string,
    input: Record<string, any>,
  ): Promise<ToolInvocationResult> {
    const adapter = this.getAdapter(connection);
    return adapter.invokeTool(connection, toolName, input);
  }

  async readResource(
    connection: Connection,
    uri: string,
  ): Promise<{ content: any; mimeType?: string }> {
    const adapter = this.getAdapter(connection);

    if (!adapter.readResource) {
      throw new NotFoundException(
        `Resource reading not supported for connection type: ${connection.type}`,
      );
    }

    return adapter.readResource(connection, uri);
  }
}
