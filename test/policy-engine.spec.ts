import { PolicyEngineService } from '../src/modules/policies/policy-engine.service';
import { Policy } from '../src/entities/policy.entity';
import { PolicyRule } from '../src/entities/policy-rule.entity';
import { PolicyEffect, MembershipRole, PolicyScope } from '../src/common/types/enums';

describe('PolicyEngineService', () => {
  let service: PolicyEngineService;
  let mockPolicyRepo: any;
  let mockRuleRepo: any;
  let mockAssignmentRepo: any;

  const tenantId = 'test-tenant-id';
  const connectionId = 'test-connection-id';

  beforeEach(() => {
    mockPolicyRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
    };
    mockRuleRepo = {
      find: jest.fn(),
    };
    mockAssignmentRepo = {
      createQueryBuilder: jest.fn(() => ({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn(),
      })),
    };

    service = new PolicyEngineService(
      mockPolicyRepo as any,
      mockRuleRepo as any,
      mockAssignmentRepo as any,
    );
  });

  describe('evaluate', () => {
    it('should return DENY when no policies exist', async () => {
      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([]);

      const result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.test',
      });

      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('No policies defined');
    });

    it('should return DENY when no rules match', async () => {
      const policy: Partial<Policy> = {
        id: 'policy-1',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-1',
            matchToolPattern: 'other.tool',
            effect: PolicyEffect.ALLOW,
            allowedRoles: [MembershipRole.OPERATOR],
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy },
      ]);

      const result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.test',
      });

      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('No matching policy rules');
    });

    it('should return ALLOW when rule matches and role is sufficient', async () => {
      const policy: Partial<Policy> = {
        id: 'policy-1',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-1',
            matchToolPattern: 'demo.*',
            effect: PolicyEffect.ALLOW,
            allowedRoles: [MembershipRole.OPERATOR],
            rateLimitPerMin: 60,
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy },
      ]);

      const result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.searchDocs',
      });

      expect(result.decision).toBe('ALLOW');
      expect(result.rateLimitPerMin).toBe(60);
    });

    it('should return DENY when role is insufficient', async () => {
      const policy: Partial<Policy> = {
        id: 'policy-1',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-1',
            matchToolPattern: 'demo.*',
            effect: PolicyEffect.ALLOW,
            allowedRoles: [MembershipRole.ADMIN],
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy },
      ]);

      const result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.VIEWER, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.searchDocs',
      });

      expect(result.decision).toBe('DENY');
    });

    it('should return REQUIRE_APPROVAL with requirements', async () => {
      const policy: Partial<Policy> = {
        id: 'policy-1',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-1',
            matchToolPattern: 'demo.createTicket',
            effect: PolicyEffect.REQUIRE_APPROVAL,
            allowedRoles: [MembershipRole.OPERATOR],
            requiredApprovals: 2,
            requiredApproverRoles: [MembershipRole.ADMIN, MembershipRole.OWNER],
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy },
      ]);

      const result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.createTicket',
      });

      expect(result.decision).toBe('REQUIRE_APPROVAL');
      expect(result.requiredApprovals).toBe(2);
      expect(result.requiredApproverRoles).toContain(MembershipRole.ADMIN);
    });

    it('should apply DENY over ALLOW when both match (precedence)', async () => {
      const policy: Partial<Policy> = {
        id: 'policy-1',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-1',
            matchToolPattern: 'demo.*',
            effect: PolicyEffect.ALLOW,
            allowedRoles: [MembershipRole.OPERATOR],
          } as PolicyRule,
          {
            id: 'rule-2',
            policyId: 'policy-1',
            matchToolPattern: 'demo.*',
            effect: PolicyEffect.DENY,
            allowedRoles: [MembershipRole.VIEWER],
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy },
      ]);

      const result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.VIEWER, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.test',
      });

      expect(result.decision).toBe('DENY');
    });

    it('should match glob patterns correctly', async () => {
      const policy: Partial<Policy> = {
        id: 'policy-1',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-1',
            matchToolPattern: 'demo.get*',
            effect: PolicyEffect.ALLOW,
            allowedRoles: [MembershipRole.OPERATOR],
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy },
      ]);

      // Should match demo.getIncident
      let result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.getIncident',
      });
      expect(result.decision).toBe('ALLOW');

      // Should match demo.getUser
      result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.getUser',
      });
      expect(result.decision).toBe('ALLOW');

      // Should NOT match demo.searchDocs
      result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.searchDocs',
      });
      expect(result.decision).toBe('DENY');
    });

    it('should respect policy priority ordering', async () => {
      const highPriorityPolicy: Partial<Policy> = {
        id: 'policy-high',
        priority: 10,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-high',
            matchToolPattern: 'demo.*',
            effect: PolicyEffect.DENY,
            allowedRoles: [MembershipRole.OPERATOR],
          } as PolicyRule,
        ],
      };

      const lowPriorityPolicy: Partial<Policy> = {
        id: 'policy-low',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-2',
            policyId: 'policy-low',
            matchToolPattern: 'demo.*',
            effect: PolicyEffect.ALLOW,
            allowedRoles: [MembershipRole.OPERATOR],
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy: lowPriorityPolicy },
        { policy: highPriorityPolicy },
      ]);

      const result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        toolName: 'demo.test',
      });

      // High priority DENY should take precedence
      expect(result.decision).toBe('DENY');
    });

    it('should match resource URI prefix', async () => {
      const policy: Partial<Policy> = {
        id: 'policy-1',
        priority: 100,
        isActive: true,
        rules: [
          {
            id: 'rule-1',
            policyId: 'policy-1',
            matchResourcePrefix: 'demo://docs/',
            effect: PolicyEffect.ALLOW,
            allowedRoles: [MembershipRole.OPERATOR],
          } as PolicyRule,
        ],
      };

      mockAssignmentRepo.createQueryBuilder().getMany.mockResolvedValue([
        { policy },
      ]);

      // Should match
      let result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        resourceUri: 'demo://docs/readme.md',
      });
      expect(result.decision).toBe('ALLOW');

      // Should NOT match
      result = await service.evaluate({
        actor: { type: 'USER', id: 'user-1', role: MembershipRole.OPERATOR, tenantId },
        tenantId,
        connectionId,
        resourceUri: 'demo://incidents/INC001',
      });
      expect(result.decision).toBe('DENY');
    });
  });
});
