import { Injectable } from '@nestjs/common';
import { McpAdapter } from '../mcp-adapter.interface';
import { Connection } from '../../entities/connection.entity';
import { ConnectionType } from '../../common/types/enums';
import {
  DiscoveryResult,
  ToolInvocationResult,
  DiscoveredTool,
  DiscoveredResource,
} from '../../common/types';

// Mock data for demo
const MOCK_INCIDENTS = [
  {
    id: 'INC001',
    title: 'Database connection timeout',
    severity: 'high',
    status: 'open',
    assignee: 'john.doe@example.com',
    createdAt: '2024-01-15T10:30:00Z',
    description: 'Production database experiencing intermittent connection timeouts',
  },
  {
    id: 'INC002',
    title: 'API rate limiting triggered',
    severity: 'medium',
    status: 'investigating',
    assignee: 'jane.smith@example.com',
    createdAt: '2024-01-15T11:45:00Z',
    description: 'External API rate limits being hit during peak hours',
  },
  {
    id: 'INC003',
    title: 'Memory leak in worker service',
    severity: 'low',
    status: 'resolved',
    assignee: 'bob.wilson@example.com',
    createdAt: '2024-01-14T09:00:00Z',
    description: 'Worker service memory usage gradually increasing over time',
  },
];

const MOCK_DOCS = [
  {
    id: 'doc-001',
    title: 'Getting Started Guide',
    content: 'Welcome to the MCP Gateway. This guide covers basic setup and configuration.',
    tags: ['setup', 'beginner', 'quickstart'],
  },
  {
    id: 'doc-002',
    title: 'API Reference',
    content: 'Complete API documentation for all endpoints including authentication, connections, and tool invocation.',
    tags: ['api', 'reference', 'endpoints'],
  },
  {
    id: 'doc-003',
    title: 'Security Best Practices',
    content: 'Guidelines for securing your MCP Gateway deployment including RBAC, encryption, and audit logging.',
    tags: ['security', 'rbac', 'encryption'],
  },
  {
    id: 'doc-004',
    title: 'Troubleshooting Guide',
    content: 'Common issues and their solutions when working with MCP connections and tool invocations.',
    tags: ['troubleshooting', 'debugging', 'errors'],
  },
];

const MOCK_SERVICES = [
  { name: 'api-gateway', status: 'running', instances: 3 },
  { name: 'worker-service', status: 'running', instances: 5 },
  { name: 'scheduler', status: 'running', instances: 1 },
  { name: 'notification-service', status: 'degraded', instances: 2 },
];

@Injectable()
export class DemoLocalAdapter implements McpAdapter {
  private ticketCounter = 1000;

  supports(connection: Connection): boolean {
    return connection.type === ConnectionType.DEMO_LOCAL;
  }

  async discover(connection: Connection): Promise<DiscoveryResult> {
    const tools: DiscoveredTool[] = [
      {
        name: 'demo.searchDocs',
        description: 'Search documentation by query string',
        schema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Search query',
            },
          },
          required: ['query'],
        },
        isSensitive: false,
      },
      {
        name: 'demo.getIncident',
        description: 'Get incident details by ID',
        schema: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'Incident ID (e.g., INC001)',
            },
          },
          required: ['id'],
        },
        isSensitive: false,
      },
      {
        name: 'demo.createTicket',
        description: 'Create a new support ticket (requires approval)',
        schema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Ticket title',
            },
            description: {
              type: 'string',
              description: 'Detailed description of the issue',
            },
            priority: {
              type: 'string',
              enum: ['low', 'medium', 'high', 'critical'],
              description: 'Ticket priority',
            },
          },
          required: ['title', 'description'],
        },
        isSensitive: true,
      },
      {
        name: 'demo.restartService',
        description: 'Restart a service (requires approval)',
        schema: {
          type: 'object',
          properties: {
            service: {
              type: 'string',
              description: 'Service name to restart',
            },
            force: {
              type: 'boolean',
              description: 'Force restart without graceful shutdown',
              default: false,
            },
          },
          required: ['service'],
        },
        isSensitive: true,
      },
      {
        name: 'demo.listServices',
        description: 'List all services and their status',
        schema: {
          type: 'object',
          properties: {},
        },
        isSensitive: false,
      },
    ];

    const resources: DiscoveredResource[] = [
      {
        uri: 'demo://incidents/',
        name: 'Incidents',
        description: 'Access to incident records',
        meta: { type: 'collection', count: MOCK_INCIDENTS.length },
      },
      {
        uri: 'demo://docs/',
        name: 'Documentation',
        description: 'Access to documentation',
        meta: { type: 'collection', count: MOCK_DOCS.length },
      },
      {
        uri: 'demo://services/',
        name: 'Services',
        description: 'Service status information',
        meta: { type: 'collection', count: MOCK_SERVICES.length },
      },
    ];

    return { tools, resources };
  }

  async invokeTool(
    connection: Connection,
    toolName: string,
    input: Record<string, any>,
  ): Promise<ToolInvocationResult> {
    // Simulate network delay
    await this.delay(100 + Math.random() * 200);

    switch (toolName) {
      case 'demo.searchDocs':
        return this.searchDocs(input.query);

      case 'demo.getIncident':
        return this.getIncident(input.id);

      case 'demo.createTicket':
        return this.createTicket(input.title, input.description, input.priority);

      case 'demo.restartService':
        return this.restartService(input.service, input.force);

      case 'demo.listServices':
        return this.listServices();

      default:
        return {
          success: false,
          error: `Unknown tool: ${toolName}`,
        };
    }
  }

  async readResource(
    connection: Connection,
    uri: string,
  ): Promise<{ content: any; mimeType?: string }> {
    await this.delay(50);

    if (uri.startsWith('demo://incidents/')) {
      const id = uri.replace('demo://incidents/', '');
      if (id) {
        const incident = MOCK_INCIDENTS.find((i) => i.id === id);
        if (incident) {
          return { content: incident, mimeType: 'application/json' };
        }
      }
      return { content: MOCK_INCIDENTS, mimeType: 'application/json' };
    }

    if (uri.startsWith('demo://docs/')) {
      const id = uri.replace('demo://docs/', '');
      if (id) {
        const doc = MOCK_DOCS.find((d) => d.id === id);
        if (doc) {
          return { content: doc, mimeType: 'application/json' };
        }
      }
      return { content: MOCK_DOCS, mimeType: 'application/json' };
    }

    if (uri.startsWith('demo://services/')) {
      return { content: MOCK_SERVICES, mimeType: 'application/json' };
    }

    return { content: null, mimeType: 'application/json' };
  }

  // Tool implementations
  private searchDocs(query: string): ToolInvocationResult {
    const queryLower = query.toLowerCase();
    const results = MOCK_DOCS.filter(
      (doc) =>
        doc.title.toLowerCase().includes(queryLower) ||
        doc.content.toLowerCase().includes(queryLower) ||
        doc.tags.some((tag) => tag.includes(queryLower)),
    );

    return {
      success: true,
      output: {
        query,
        resultCount: results.length,
        results: results.map((doc) => ({
          id: doc.id,
          title: doc.title,
          snippet: doc.content.substring(0, 100) + '...',
          tags: doc.tags,
        })),
      },
    };
  }

  private getIncident(id: string): ToolInvocationResult {
    const incident = MOCK_INCIDENTS.find(
      (i) => i.id.toLowerCase() === id.toLowerCase(),
    );

    if (!incident) {
      return {
        success: false,
        error: `Incident not found: ${id}`,
      };
    }

    return {
      success: true,
      output: incident,
    };
  }

  private createTicket(
    title: string,
    description: string,
    priority: string = 'medium',
  ): ToolInvocationResult {
    this.ticketCounter++;
    const ticketId = `TKT${this.ticketCounter}`;

    return {
      success: true,
      output: {
        ticketId,
        title,
        description,
        priority,
        status: 'open',
        createdAt: new Date().toISOString(),
        message: `Ticket ${ticketId} created successfully`,
      },
    };
  }

  private restartService(service: string, force: boolean = false): ToolInvocationResult {
    const serviceInfo = MOCK_SERVICES.find(
      (s) => s.name.toLowerCase() === service.toLowerCase(),
    );

    if (!serviceInfo) {
      return {
        success: false,
        error: `Service not found: ${service}. Available services: ${MOCK_SERVICES.map((s) => s.name).join(', ')}`,
      };
    }

    return {
      success: true,
      output: {
        service: serviceInfo.name,
        action: force ? 'force_restart' : 'graceful_restart',
        previousStatus: serviceInfo.status,
        newStatus: 'restarting',
        estimatedDowntime: force ? '5s' : '30s',
        message: `Service ${serviceInfo.name} is being restarted${force ? ' (forced)' : ''}`,
        timestamp: new Date().toISOString(),
      },
    };
  }

  private listServices(): ToolInvocationResult {
    return {
      success: true,
      output: {
        services: MOCK_SERVICES,
        totalCount: MOCK_SERVICES.length,
        healthySount: MOCK_SERVICES.filter((s) => s.status === 'running').length,
      },
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
