import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { dataSourceOptions } from '../../config/data-source';

// Entities
import { Tenant } from '../../entities/tenant.entity';
import { User } from '../../entities/user.entity';
import { Membership } from '../../entities/membership.entity';
import { Project } from '../../entities/project.entity';
import { ApiKey } from '../../entities/api-key.entity';
import { Connection } from '../../entities/connection.entity';
import { ToolCatalog } from '../../entities/tool-catalog.entity';
import { ResourceCatalog } from '../../entities/resource-catalog.entity';
import { Policy } from '../../entities/policy.entity';
import { PolicyRule } from '../../entities/policy-rule.entity';
import { PolicyAssignment } from '../../entities/policy-assignment.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import { ToolCall } from '../../entities/tool-call.entity';
import { ApprovalRequest } from '../../entities/approval-request.entity';

import {
  MembershipRole,
  ConnectionType,
  PolicyEffect,
  PolicyScope,
  AuditAction,
  ToolCallStatus,
  ApprovalStatus,
} from '../../common/types/enums';

async function seed() {
  console.log('🌱 Starting database seed...\n');

  const dataSource = new DataSource({
    ...dataSourceOptions,
    entities: [
      Tenant,
      User,
      Membership,
      Project,
      ApiKey,
      Connection,
      ToolCatalog,
      ResourceCatalog,
      Policy,
      PolicyRule,
      PolicyAssignment,
      AuditLog,
      ToolCall,
      ApprovalRequest,
    ],
  });

  await dataSource.initialize();
  console.log('✅ Database connected\n');

  // Password for all demo users
  const password = 'Demo1234!';
  const passwordHash = await bcrypt.hash(password, 10);

  // 1. Create Tenant
  console.log('Creating tenant...');
  const tenantRepo = dataSource.getRepository(Tenant);
  let tenant = await tenantRepo.findOne({ where: { slug: 'demogate' } });

  if (!tenant) {
    tenant = tenantRepo.create({
      name: 'DemoGate',
      slug: 'demogate',
    });
    tenant = await tenantRepo.save(tenant);
    console.log(`  ✅ Tenant created: ${tenant.name} (${tenant.id})`);
  } else {
    console.log(`  ⏩ Tenant already exists: ${tenant.name}`);
  }

  // 2. Create Users
  console.log('\nCreating users...');
  const userRepo = dataSource.getRepository(User);
  const membershipRepo = dataSource.getRepository(Membership);

  const usersData = [
    { email: 'owner@demo.local', name: 'Demo Owner', role: MembershipRole.OWNER },
    { email: 'admin@demo.local', name: 'Demo Admin', role: MembershipRole.ADMIN },
    { email: 'operator@demo.local', name: 'Demo Operator', role: MembershipRole.OPERATOR },
    { email: 'viewer@demo.local', name: 'Demo Viewer', role: MembershipRole.VIEWER },
  ];

  const users: Record<string, User> = {};

  for (const userData of usersData) {
    let user = await userRepo.findOne({ where: { email: userData.email } });

    if (!user) {
      user = userRepo.create({
        email: userData.email,
        name: userData.name,
        passwordHash,
      });
      user = await userRepo.save(user);
      console.log(`  ✅ User created: ${userData.email}`);

      // Create membership
      const membership = membershipRepo.create({
        tenantId: tenant.id,
        userId: user.id,
        role: userData.role,
      });
      await membershipRepo.save(membership);
      console.log(`     └─ Membership: ${userData.role}`);
    } else {
      console.log(`  ⏩ User already exists: ${userData.email}`);
    }

    users[userData.role] = user;
  }

  // 3. Create Project and API Key
  console.log('\nCreating project and API key...');
  const projectRepo = dataSource.getRepository(Project);
  const apiKeyRepo = dataSource.getRepository(ApiKey);

  let project = await projectRepo.findOne({
    where: { tenantId: tenant.id, name: 'DemoProject' },
  });

  if (!project) {
    project = projectRepo.create({
      tenantId: tenant.id,
      name: 'DemoProject',
      description: 'Demo project for testing MCP Gateway',
    });
    project = await projectRepo.save(project);
    console.log(`  ✅ Project created: ${project.name}`);

    // Create API key
    const plainKey = `mcp_demo_${crypto.randomBytes(24).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(plainKey).digest('hex');

    const apiKey = apiKeyRepo.create({
      projectId: project.id,
      name: 'Demo API Key',
      keyHash,
      createdById: users[MembershipRole.OWNER].id,
      isActive: true,
    });
    await apiKeyRepo.save(apiKey);

    console.log(`  ✅ API Key created`);
    console.log('\n  ⚠️  SAVE THIS API KEY - IT WILL NOT BE SHOWN AGAIN:');
    console.log(`  📋 ${plainKey}\n`);
  } else {
    console.log(`  ⏩ Project already exists: ${project.name}`);
  }

  // 4. Create Connection
  console.log('Creating connection...');
  const connectionRepo = dataSource.getRepository(Connection);
  const toolRepo = dataSource.getRepository(ToolCatalog);
  const resourceRepo = dataSource.getRepository(ResourceCatalog);

  let connection = await connectionRepo.findOne({
    where: { tenantId: tenant.id, name: 'DemoLocal' },
  });

  if (!connection) {
    connection = connectionRepo.create({
      tenantId: tenant.id,
      name: 'DemoLocal',
      type: ConnectionType.DEMO_LOCAL,
      isActive: true,
    });
    connection = await connectionRepo.save(connection);
    console.log(`  ✅ Connection created: ${connection.name}`);

    // Create tool catalog entries
    const tools = [
      { name: 'demo.searchDocs', description: 'Search documentation', isSensitive: false },
      { name: 'demo.getIncident', description: 'Get incident details', isSensitive: false },
      { name: 'demo.createTicket', description: 'Create support ticket', isSensitive: true },
      { name: 'demo.restartService', description: 'Restart a service', isSensitive: true },
      { name: 'demo.listServices', description: 'List all services', isSensitive: false },
    ];

    for (const tool of tools) {
      const toolEntry = toolRepo.create({
        connectionId: connection.id,
        toolName: tool.name,
        description: tool.description,
        isSensitive: tool.isSensitive,
        lastDiscoveredAt: new Date(),
      });
      await toolRepo.save(toolEntry);
    }
    console.log(`  ✅ Tool catalog populated: ${tools.length} tools`);

    // Create resource catalog entries
    const resources = [
      { uri: 'demo://incidents/', name: 'Incidents' },
      { uri: 'demo://docs/', name: 'Documentation' },
      { uri: 'demo://services/', name: 'Services' },
    ];

    for (const resource of resources) {
      const resourceEntry = resourceRepo.create({
        connectionId: connection.id,
        resourceUri: resource.uri,
        name: resource.name,
        lastDiscoveredAt: new Date(),
      });
      await resourceRepo.save(resourceEntry);
    }
    console.log(`  ✅ Resource catalog populated: ${resources.length} resources`);
  } else {
    console.log(`  ⏩ Connection already exists: ${connection.name}`);
  }

  // 5. Create Policies
  console.log('\nCreating policies...');
  const policyRepo = dataSource.getRepository(Policy);
  const ruleRepo = dataSource.getRepository(PolicyRule);
  const assignmentRepo = dataSource.getRepository(PolicyAssignment);

  // Policy 1: Viewer Restrictions (highest priority - evaluated first)
  let viewerPolicy = await policyRepo.findOne({
    where: { tenantId: tenant.id, name: 'Viewer Restrictions' },
  });

  if (!viewerPolicy) {
    viewerPolicy = policyRepo.create({
      tenantId: tenant.id,
      name: 'Viewer Restrictions',
      description: 'Deny all tool invocations for viewers',
      priority: 50, // Higher priority (lower number)
      isActive: true,
    });
    viewerPolicy = await policyRepo.save(viewerPolicy);

    // Rule: Deny all for viewers
    const viewerRule = ruleRepo.create({
      policyId: viewerPolicy.id,
      matchToolPattern: '*',
      effect: PolicyEffect.DENY,
      allowedRoles: [MembershipRole.VIEWER],
    });
    await ruleRepo.save(viewerRule);

    // Assignment
    const viewerAssignment = assignmentRepo.create({
      tenantId: tenant.id,
      policyId: viewerPolicy.id,
      scope: PolicyScope.TENANT,
    });
    await assignmentRepo.save(viewerAssignment);

    console.log(`  ✅ Policy created: ${viewerPolicy.name}`);
  } else {
    console.log(`  ⏩ Policy already exists: ${viewerPolicy.name}`);
  }

  // Policy 2: Sensitive Actions
  let sensitivePolicy = await policyRepo.findOne({
    where: { tenantId: tenant.id, name: 'Sensitive Actions' },
  });

  if (!sensitivePolicy) {
    sensitivePolicy = policyRepo.create({
      tenantId: tenant.id,
      name: 'Sensitive Actions',
      description: 'Require approval for sensitive tools',
      priority: 75,
      isActive: true,
    });
    sensitivePolicy = await policyRepo.save(sensitivePolicy);

    // Rule: createTicket requires approval
    const createTicketRule = ruleRepo.create({
      policyId: sensitivePolicy.id,
      matchToolPattern: 'demo.createTicket',
      effect: PolicyEffect.REQUIRE_APPROVAL,
      allowedRoles: [MembershipRole.OPERATOR, MembershipRole.ADMIN, MembershipRole.OWNER],
      requiredApprovals: 2,
      requiredApproverRoles: [MembershipRole.ADMIN, MembershipRole.OWNER],
    });
    await ruleRepo.save(createTicketRule);

    // Rule: restartService requires approval
    const restartRule = ruleRepo.create({
      policyId: sensitivePolicy.id,
      matchToolPattern: 'demo.restartService',
      effect: PolicyEffect.REQUIRE_APPROVAL,
      allowedRoles: [MembershipRole.OPERATOR, MembershipRole.ADMIN, MembershipRole.OWNER],
      requiredApprovals: 2,
      requiredApproverRoles: [MembershipRole.ADMIN, MembershipRole.OWNER],
    });
    await ruleRepo.save(restartRule);

    // Assignment
    const sensitiveAssignment = assignmentRepo.create({
      tenantId: tenant.id,
      policyId: sensitivePolicy.id,
      scope: PolicyScope.TENANT,
    });
    await assignmentRepo.save(sensitiveAssignment);

    console.log(`  ✅ Policy created: ${sensitivePolicy.name}`);
  } else {
    console.log(`  ⏩ Policy already exists: ${sensitivePolicy.name}`);
  }

  // Policy 3: Operator Access
  let operatorPolicy = await policyRepo.findOne({
    where: { tenantId: tenant.id, name: 'Operator Access' },
  });

  if (!operatorPolicy) {
    operatorPolicy = policyRepo.create({
      tenantId: tenant.id,
      name: 'Operator Access',
      description: 'Allow operators to access safe tools',
      priority: 100, // Lower priority (higher number)
      isActive: true,
    });
    operatorPolicy = await policyRepo.save(operatorPolicy);

    // Rule: Allow searchDocs
    const searchRule = ruleRepo.create({
      policyId: operatorPolicy.id,
      matchToolPattern: 'demo.searchDocs',
      effect: PolicyEffect.ALLOW,
      allowedRoles: [MembershipRole.OPERATOR, MembershipRole.ADMIN, MembershipRole.OWNER],
      rateLimitPerMin: 60,
    });
    await ruleRepo.save(searchRule);

    // Rule: Allow getIncident
    const incidentRule = ruleRepo.create({
      policyId: operatorPolicy.id,
      matchToolPattern: 'demo.getIncident',
      effect: PolicyEffect.ALLOW,
      allowedRoles: [MembershipRole.OPERATOR, MembershipRole.ADMIN, MembershipRole.OWNER],
      rateLimitPerMin: 60,
    });
    await ruleRepo.save(incidentRule);

    // Rule: Allow listServices
    const listServicesRule = ruleRepo.create({
      policyId: operatorPolicy.id,
      matchToolPattern: 'demo.listServices',
      effect: PolicyEffect.ALLOW,
      allowedRoles: [MembershipRole.OPERATOR, MembershipRole.ADMIN, MembershipRole.OWNER],
      rateLimitPerMin: 30,
    });
    await ruleRepo.save(listServicesRule);

    // Assignment
    const operatorAssignment = assignmentRepo.create({
      tenantId: tenant.id,
      policyId: operatorPolicy.id,
      scope: PolicyScope.TENANT,
    });
    await assignmentRepo.save(operatorAssignment);

    console.log(`  ✅ Policy created: ${operatorPolicy.name}`);
  } else {
    console.log(`  ⏩ Policy already exists: ${operatorPolicy.name}`);
  }

  // 6. Create Sample Audit Logs
  console.log('\nCreating sample audit logs...');
  const auditRepo = dataSource.getRepository(AuditLog);

  const existingLogs = await auditRepo.count({ where: { tenantId: tenant.id } });
  if (existingLogs === 0) {
    const auditLogs = [
      {
        action: AuditAction.AUTH_LOGIN,
        actorUserId: users[MembershipRole.OPERATOR].id,
        metaJson: { email: 'operator@demo.local' },
      },
      {
        action: AuditAction.CONNECTION_DISCOVER,
        actorUserId: users[MembershipRole.ADMIN].id,
        entityType: 'Connection',
        entityId: connection.id,
        metaJson: { tools: 5, resources: 3 },
      },
      {
        action: AuditAction.TOOL_INVOKE,
        actorUserId: users[MembershipRole.OPERATOR].id,
        entityType: 'ToolCall',
        metaJson: { toolName: 'demo.searchDocs', latencyMs: 150 },
      },
      {
        action: AuditAction.TOOL_INVOKE,
        actorUserId: users[MembershipRole.OPERATOR].id,
        entityType: 'ToolCall',
        metaJson: { toolName: 'demo.getIncident', latencyMs: 120 },
      },
      {
        action: AuditAction.TOOL_INVOKE_PENDING_APPROVAL,
        actorUserId: users[MembershipRole.OPERATOR].id,
        entityType: 'ToolCall',
        metaJson: { toolName: 'demo.createTicket', requiredApprovals: 2 },
      },
    ];

    for (const log of auditLogs) {
      const entry = auditRepo.create({
        tenantId: tenant.id,
        ...log,
      });
      await auditRepo.save(entry);
    }
    console.log(`  ✅ Created ${auditLogs.length} audit log entries`);
  } else {
    console.log(`  ⏩ Audit logs already exist (${existingLogs} entries)`);
  }

  // 7. Create Sample Tool Calls
  console.log('\nCreating sample tool calls...');
  const toolCallRepo = dataSource.getRepository(ToolCall);
  const approvalRepo = dataSource.getRepository(ApprovalRequest);

  const existingCalls = await toolCallRepo.count({ where: { tenantId: tenant.id } });
  if (existingCalls === 0) {
    // Completed call
    const completedCall = toolCallRepo.create({
      tenantId: tenant.id,
      connectionId: connection.id,
      toolName: 'demo.searchDocs',
      inputJson: { query: 'authentication' },
      outputJson: { resultCount: 3, results: [] },
      status: ToolCallStatus.COMPLETED,
      requestedByUserId: users[MembershipRole.OPERATOR].id,
      policyDecision: 'ALLOW',
      startedAt: new Date(Date.now() - 60000),
      endedAt: new Date(Date.now() - 59850),
      latencyMs: 150,
    });
    await toolCallRepo.save(completedCall);

    // Pending approval call
    const pendingCall = toolCallRepo.create({
      tenantId: tenant.id,
      connectionId: connection.id,
      toolName: 'demo.createTicket',
      inputJson: { title: 'Test Ticket', description: 'This is a test' },
      status: ToolCallStatus.WAITING_APPROVAL,
      requestedByUserId: users[MembershipRole.OPERATOR].id,
      policyDecision: 'REQUIRE_APPROVAL',
      policyReason: 'Tool requires 2 approvals from ADMIN or OWNER',
    });
    const savedPendingCall = await toolCallRepo.save(pendingCall);

    // Create approval request for pending call
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const approvalRequest = approvalRepo.create({
      tenantId: tenant.id,
      toolCallId: savedPendingCall.id,
      status: ApprovalStatus.PENDING,
      requiredApprovals: 2,
      requiredRoles: [MembershipRole.ADMIN, MembershipRole.OWNER],
      reason: 'Tool "demo.createTicket" requires approval',
      expiresAt,
    });
    await approvalRepo.save(approvalRequest);

    console.log(`  ✅ Created sample tool calls and approval request`);
  } else {
    console.log(`  ⏩ Tool calls already exist (${existingCalls} entries)`);
  }

  await dataSource.destroy();

  console.log('\n✅ Seed completed successfully!');
  console.log('\n📝 Demo credentials:');
  console.log('   Email: operator@demo.local (or owner/admin/viewer@demo.local)');
  console.log('   Password: Demo1234!');
  console.log('\n🚀 Start the server with: npm run start:dev');
}

seed().catch((error) => {
  console.error('❌ Seed failed:', error);
  process.exit(1);
});
