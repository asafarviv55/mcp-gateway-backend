import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RedactionProfile } from '../../entities/redaction-profile.entity';
import { RedactionAppliedLog } from '../../entities/redaction-applied-log.entity';
import { RedactionResult } from '../../common/types';

interface RedactionPattern {
  name: string;
  pattern: RegExp;
  replacement: string;
}

const DEFAULT_PATTERNS: RedactionPattern[] = [
  {
    name: 'email',
    pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: '[EMAIL REDACTED]',
  },
  {
    name: 'phone',
    pattern: /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,
    replacement: '[PHONE REDACTED]',
  },
  {
    name: 'israeliId',
    pattern: /\b\d{9}\b/g,
    replacement: '[ID REDACTED]',
  },
  {
    name: 'creditCard',
    pattern: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g,
    replacement: '[CARD REDACTED]',
  },
  {
    name: 'ssn',
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
    replacement: '[SSN REDACTED]',
  },
  {
    name: 'ipAddress',
    pattern: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    replacement: '[IP REDACTED]',
  },
];

@Injectable()
export class RedactionService {
  constructor(
    @InjectRepository(RedactionProfile)
    private profileRepository: Repository<RedactionProfile>,
    @InjectRepository(RedactionAppliedLog)
    private logRepository: Repository<RedactionAppliedLog>,
  ) {}

  async applyDefault(data: any): Promise<RedactionResult> {
    return this.applyPatterns(data, DEFAULT_PATTERNS);
  }

  async applyProfile(
    data: any,
    profileId: string,
  ): Promise<RedactionResult> {
    const profile = await this.profileRepository.findOne({
      where: { id: profileId, isActive: true },
    });

    if (!profile) {
      return this.applyDefault(data);
    }

    const patterns: RedactionPattern[] = profile.patternsJson
      .filter((p) => p.enabled)
      .map((p) => ({
        name: p.name,
        pattern: new RegExp(p.pattern, 'g'),
        replacement: p.replacement,
      }));

    return this.applyPatterns(data, patterns);
  }

  private applyPatterns(
    data: any,
    patterns: RedactionPattern[],
  ): RedactionResult {
    const fieldsRedacted: string[] = [];
    const patternsMatched: string[] = [];

    const redact = (value: any, path: string): any => {
      if (value === null || value === undefined) {
        return value;
      }

      if (typeof value === 'string') {
        let redacted = value;
        let wasRedacted = false;

        for (const pattern of patterns) {
          if (pattern.pattern.test(redacted)) {
            redacted = redacted.replace(pattern.pattern, pattern.replacement);
            wasRedacted = true;
            if (!patternsMatched.includes(pattern.name)) {
              patternsMatched.push(pattern.name);
            }
          }
          // Reset regex lastIndex
          pattern.pattern.lastIndex = 0;
        }

        if (wasRedacted) {
          fieldsRedacted.push(path);
        }

        return redacted;
      }

      if (Array.isArray(value)) {
        return value.map((item, index) => redact(item, `${path}[${index}]`));
      }

      if (typeof value === 'object') {
        const result: Record<string, any> = {};
        for (const [key, val] of Object.entries(value)) {
          result[key] = redact(val, path ? `${path}.${key}` : key);
        }
        return result;
      }

      return value;
    };

    const redacted = redact(data, '');

    return {
      redacted,
      fieldsRedacted,
      patternsMatched,
    };
  }

  async logRedaction(
    toolCallId: string,
    profileId: string | null,
    fieldsRedacted: string[],
    patternsMatched: string[],
  ): Promise<void> {
    const log = this.logRepository.create({
      toolCallId,
      profileId,
      fieldsRedactedJson: fieldsRedacted,
      patternsMatchedJson: patternsMatched,
    });

    await this.logRepository.save(log);
  }

  // Profile management
  async findAllProfiles(tenantId: string): Promise<RedactionProfile[]> {
    return this.profileRepository.find({
      where: { tenantId },
      order: { name: 'ASC' },
    });
  }

  async createProfile(
    tenantId: string,
    data: {
      name: string;
      description?: string;
      patternsJson: RedactionProfile['patternsJson'];
    },
  ): Promise<RedactionProfile> {
    const profile = this.profileRepository.create({
      tenantId,
      ...data,
    });

    return this.profileRepository.save(profile);
  }

  async updateProfile(
    id: string,
    tenantId: string,
    data: Partial<{
      name: string;
      description: string;
      patternsJson: RedactionProfile['patternsJson'];
      isActive: boolean;
    }>,
  ): Promise<RedactionProfile> {
    await this.profileRepository.update({ id, tenantId }, data);
    return this.profileRepository.findOne({ where: { id, tenantId } });
  }

  async deleteProfile(id: string, tenantId: string): Promise<void> {
    await this.profileRepository.delete({ id, tenantId });
  }
}
