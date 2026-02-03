import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Policy } from '../../entities/policy.entity';
import { PolicyRule } from '../../entities/policy-rule.entity';
import { PolicyAssignment } from '../../entities/policy-assignment.entity';
import { CreatePolicyDto, UpdatePolicyDto, CreatePolicyRuleDto } from './dto';
import { PolicyScope } from '../../common/types/enums';

@Injectable()
export class PoliciesService {
  constructor(
    @InjectRepository(Policy)
    private policyRepository: Repository<Policy>,
    @InjectRepository(PolicyRule)
    private ruleRepository: Repository<PolicyRule>,
    @InjectRepository(PolicyAssignment)
    private assignmentRepository: Repository<PolicyAssignment>,
  ) {}

  async findAll(tenantId: string): Promise<Policy[]> {
    return this.policyRepository.find({
      where: { tenantId },
      relations: ['rules', 'assignments'],
      order: { priority: 'ASC', createdAt: 'DESC' },
    });
  }

  async findOne(id: string, tenantId: string): Promise<Policy> {
    const policy = await this.policyRepository.findOne({
      where: { id, tenantId },
      relations: ['rules', 'assignments'],
    });

    if (!policy) {
      throw new NotFoundException('Policy not found');
    }

    return policy;
  }

  async create(tenantId: string, dto: CreatePolicyDto): Promise<Policy> {
    const policy = this.policyRepository.create({
      tenantId,
      name: dto.name,
      description: dto.description,
      priority: dto.priority || 100,
      isActive: dto.isActive ?? true,
    });

    const savedPolicy = await this.policyRepository.save(policy);

    // Create tenant-level assignment by default
    const assignment = this.assignmentRepository.create({
      tenantId,
      policyId: savedPolicy.id,
      scope: PolicyScope.TENANT,
    });

    await this.assignmentRepository.save(assignment);

    return this.findOne(savedPolicy.id, tenantId);
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdatePolicyDto,
  ): Promise<Policy> {
    const policy = await this.findOne(id, tenantId);

    Object.assign(policy, dto);

    await this.policyRepository.save(policy);

    return this.findOne(id, tenantId);
  }

  async delete(id: string, tenantId: string): Promise<void> {
    const policy = await this.findOne(id, tenantId);
    await this.policyRepository.remove(policy);
  }

  // Policy Rules
  async getRules(policyId: string, tenantId: string): Promise<PolicyRule[]> {
    await this.findOne(policyId, tenantId); // Verify policy exists

    return this.ruleRepository.find({
      where: { policyId },
      order: { createdAt: 'ASC' },
    });
  }

  async createRule(
    policyId: string,
    tenantId: string,
    dto: CreatePolicyRuleDto,
  ): Promise<PolicyRule> {
    await this.findOne(policyId, tenantId); // Verify policy exists

    const rule = this.ruleRepository.create({
      policyId,
      matchConnectionId: dto.matchConnectionId,
      matchToolPattern: dto.matchToolPattern,
      matchResourcePrefix: dto.matchResourcePrefix,
      matchActionType: dto.matchActionType,
      effect: dto.effect,
      allowedRoles: dto.allowedRoles || [],
      envRestrictions: dto.envRestrictions || [],
      rateLimitPerMin: dto.rateLimitPerMin,
      requiredApprovals: dto.requiredApprovals,
      requiredApproverRoles: dto.requiredApproverRoles || [],
    });

    return this.ruleRepository.save(rule);
  }

  async deleteRule(
    policyId: string,
    ruleId: string,
    tenantId: string,
  ): Promise<void> {
    await this.findOne(policyId, tenantId); // Verify policy exists

    const rule = await this.ruleRepository.findOne({
      where: { id: ruleId, policyId },
    });

    if (!rule) {
      throw new NotFoundException('Rule not found');
    }

    await this.ruleRepository.remove(rule);
  }

  // Policy Assignments
  async assignToProject(
    policyId: string,
    projectId: string,
    tenantId: string,
  ): Promise<PolicyAssignment> {
    await this.findOne(policyId, tenantId); // Verify policy exists

    const existing = await this.assignmentRepository.findOne({
      where: { policyId, projectId, scope: PolicyScope.PROJECT },
    });

    if (existing) {
      return existing;
    }

    const assignment = this.assignmentRepository.create({
      tenantId,
      policyId,
      projectId,
      scope: PolicyScope.PROJECT,
    });

    return this.assignmentRepository.save(assignment);
  }

  async removeAssignment(assignmentId: string, tenantId: string): Promise<void> {
    const assignment = await this.assignmentRepository.findOne({
      where: { id: assignmentId, tenantId },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    await this.assignmentRepository.remove(assignment);
  }
}
