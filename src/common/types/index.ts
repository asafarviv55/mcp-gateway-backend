export * from './enums';

export interface JwtPayload {
  sub: string;
  email: string;
  tenantId?: string;
}

export interface RequestUser {
  id: string;
  email: string;
  tenantId?: string;
  role?: string;
}

export interface PolicyContext {
  actor: {
    type: 'USER' | 'APIKEY';
    id: string;
    role?: string;
    tenantId: string;
  };
  tenantId: string;
  projectId?: string;
  connectionId: string;
  toolName?: string;
  resourceUri?: string;
  actionType?: string;
  environment?: string;
}

export interface PolicyEvaluation {
  decision: 'ALLOW' | 'DENY' | 'REQUIRE_APPROVAL';
  reason: string;
  matchedRules: any[];
  requiredApprovals?: number;
  requiredApproverRoles?: string[];
  rateLimitPerMin?: number;
}

export interface DiscoveredTool {
  name: string;
  description?: string;
  schema: any;
  isSensitive?: boolean;
}

export interface DiscoveredResource {
  uri: string;
  name?: string;
  description?: string;
  meta?: any;
}

export interface DiscoveryResult {
  tools: DiscoveredTool[];
  resources: DiscoveredResource[];
}

export interface ToolInvocationResult {
  success: boolean;
  output?: any;
  error?: string;
}

export interface RedactionResult {
  redacted: any;
  fieldsRedacted: string[];
  patternsMatched: string[];
}
