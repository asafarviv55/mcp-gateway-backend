import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Policy } from '../../entities/policy.entity';
import { PolicyRule } from '../../entities/policy-rule.entity';
import { PolicyAssignment } from '../../entities/policy-assignment.entity';
import {
  PolicyContext,
  PolicyEvaluation,
} from '../../common/types';
import { PolicyEffect, PolicyScope, MembershipRole, hasRole } from '../../common/types/enums';

@Injectable()
export class PolicyEngineService {
  constructor(
    @InjectRepository(Policy)
    private policyRepository: Repository<Policy>,
    @InjectRepository(PolicyRule)
    private ruleRepository: Repository<PolicyRule>,
    @InjectRepository(PolicyAssignment)
    private assignmentRepository: Repository<PolicyAssignment>,
  ) {}

  async evaluate(context: PolicyContext): Promise<PolicyEvaluation> {
    // Load applicable policies
    const policies = await this.loadApplicablePolicies(
      context.tenantId,
      context.projectId,
    );

    if (policies.length === 0) {
      return {
        decision: 'DENY',
        reason: 'No policies defined for this tenant',
        matchedRules: [],
      };
    }

    // Collect all matching rules across policies
    const matchingRules: { rule: PolicyRule; policy: Policy }[] = [];

    for (const policy of policies) {
      for (const rule of policy.rules || []) {
        if (this.ruleMatches(rule, context)) {
          matchingRules.push({ rule, policy });
        }
      }
    }

    if (matchingRules.length === 0) {
      return {
        decision: 'DENY',
        reason: 'No matching policy rules found',
        matchedRules: [],
      };
    }

    // Sort by policy priority (lower number = higher priority)
    matchingRules.sort((a, b) => a.policy.priority - b.policy.priority);

    // Apply rule precedence: DENY > REQUIRE_APPROVAL > ALLOW
    let denyRule: PolicyRule | null = null;
    let approvalRule: PolicyRule | null = null;
    let allowRule: PolicyRule | null = null;
    let rateLimitPerMin: number | null = null;

    for (const { rule } of matchingRules) {
      // Check role-based access
      if (rule.allowedRoles && rule.allowedRoles.length > 0) {
        const actorRole = context.actor.role as MembershipRole;
        const hasAccess = rule.allowedRoles.some((allowedRole) => {
          if (!actorRole) return false;
          return hasRole(actorRole, allowedRole as MembershipRole);
        });

        if (!hasAccess) {
          continue; // Skip this rule if actor doesn't have required role
        }
      }

      // Check environment restrictions
      if (rule.envRestrictions && rule.envRestrictions.length > 0) {
        if (
          context.environment &&
          !rule.envRestrictions.includes(context.environment)
        ) {
          continue; // Skip if environment doesn't match
        }
      }

      // Track rate limit (use most restrictive)
      if (rule.rateLimitPerMin) {
        if (!rateLimitPerMin || rule.rateLimitPerMin < rateLimitPerMin) {
          rateLimitPerMin = rule.rateLimitPerMin;
        }
      }

      // Apply effect
      switch (rule.effect) {
        case PolicyEffect.DENY:
          if (!denyRule) denyRule = rule;
          break;
        case PolicyEffect.REQUIRE_APPROVAL:
          if (!approvalRule) approvalRule = rule;
          break;
        case PolicyEffect.ALLOW:
          if (!allowRule) allowRule = rule;
          break;
      }
    }

    // Return decision based on precedence
    if (denyRule) {
      return {
        decision: 'DENY',
        reason: this.buildReason(denyRule, 'denied'),
        matchedRules: [denyRule],
        rateLimitPerMin,
      };
    }

    if (approvalRule) {
      return {
        decision: 'REQUIRE_APPROVAL',
        reason: this.buildReason(approvalRule, 'requires approval'),
        matchedRules: [approvalRule],
        requiredApprovals: approvalRule.requiredApprovals || 1,
        requiredApproverRoles: approvalRule.requiredApproverRoles || [],
        rateLimitPerMin,
      };
    }

    if (allowRule) {
      return {
        decision: 'ALLOW',
        reason: this.buildReason(allowRule, 'allowed'),
        matchedRules: [allowRule],
        rateLimitPerMin,
      };
    }

    // Default deny
    return {
      decision: 'DENY',
      reason: 'No applicable policy rules found for the actor role',
      matchedRules: matchingRules.map((m) => m.rule),
    };
  }

  private async loadApplicablePolicies(
    tenantId: string,
    projectId?: string,
  ): Promise<Policy[]> {
    // Get all active policy assignments for the tenant
    const query = this.assignmentRepository
      .createQueryBuilder('assignment')
      .leftJoinAndSelect('assignment.policy', 'policy')
      .leftJoinAndSelect('policy.rules', 'rules')
      .where('assignment.tenantId = :tenantId', { tenantId })
      .andWhere('policy.isActive = :isActive', { isActive: true });

    if (projectId) {
      query.andWhere(
        '(assignment.scope = :tenantScope OR (assignment.scope = :projectScope AND assignment.projectId = :projectId))',
        {
          tenantScope: PolicyScope.TENANT,
          projectScope: PolicyScope.PROJECT,
          projectId,
        },
      );
    } else {
      query.andWhere('assignment.scope = :tenantScope', {
        tenantScope: PolicyScope.TENANT,
      });
    }

    const assignments = await query.getMany();

    return assignments
      .map((a) => a.policy)
      .filter((p) => p !== null)
      .sort((a, b) => a.priority - b.priority);
  }

  private ruleMatches(rule: PolicyRule, context: PolicyContext): boolean {
    // Match connection
    if (rule.matchConnectionId && rule.matchConnectionId !== context.connectionId) {
      return false;
    }

    // Match tool name (supports glob patterns)
    if (rule.matchToolPattern && context.toolName) {
      if (!this.globMatch(rule.matchToolPattern, context.toolName)) {
        return false;
      }
    }

    // Match resource URI prefix
    if (rule.matchResourcePrefix && context.resourceUri) {
      if (!context.resourceUri.startsWith(rule.matchResourcePrefix)) {
        return false;
      }
    }

    // Match action type
    if (rule.matchActionType && context.actionType) {
      if (rule.matchActionType !== context.actionType) {
        return false;
      }
    }

    return true;
  }

  private globMatch(pattern: string, value: string): boolean {
    // Convert glob pattern to regex
    // Supports: * (any characters), ? (single character)
    const regexPattern = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&') // Escape special regex chars
      .replace(/\*/g, '.*') // * matches any characters
      .replace(/\?/g, '.'); // ? matches single character

    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(value);
  }

  private buildReason(rule: PolicyRule, action: string): string {
    const parts: string[] = [];

    if (rule.matchToolPattern) {
      parts.push(`tool "${rule.matchToolPattern}"`);
    }

    if (rule.matchResourcePrefix) {
      parts.push(`resource "${rule.matchResourcePrefix}*"`);
    }

    if (rule.allowedRoles && rule.allowedRoles.length > 0) {
      parts.push(`for roles [${rule.allowedRoles.join(', ')}]`);
    }

    const target = parts.length > 0 ? parts.join(' ') : 'this action';
    return `Access to ${target} is ${action} by policy rule`;
  }

  // Simulation endpoint helper
  async simulate(context: PolicyContext): Promise<{
    evaluation: PolicyEvaluation;
    policies: Policy[];
    allMatchingRules: PolicyRule[];
  }> {
    const policies = await this.loadApplicablePolicies(
      context.tenantId,
      context.projectId,
    );

    const allMatchingRules: PolicyRule[] = [];
    for (const policy of policies) {
      for (const rule of policy.rules || []) {
        if (this.ruleMatches(rule, context)) {
          allMatchingRules.push(rule);
        }
      }
    }

    const evaluation = await this.evaluate(context);

    return {
      evaluation,
      policies,
      allMatchingRules,
    };
  }
}
