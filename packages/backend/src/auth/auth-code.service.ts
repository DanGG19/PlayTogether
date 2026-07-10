import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';

interface StoredAuthCode {
  accessToken: string;
  expiresAt: number;
}

const authCodeTtlMs = 60_000;

@Injectable()
export class AuthCodeService {
  // MVP: Map en memoria. En produccion debe migrarse a Redis
  // para soportar multiples instancias de backend.
  private readonly codes = new Map<string, StoredAuthCode>();

  createCode(accessToken: string): string {
    this.cleanupExpiredCodes();

    const code = randomBytes(32).toString('base64url');

    this.codes.set(code, {
      accessToken,
      expiresAt: Date.now() + authCodeTtlMs,
    });

    return code;
  }

  consumeCode(code: string): string {
    this.cleanupExpiredCodes();

    const storedCode = this.codes.get(code);
    this.codes.delete(code);

    if (!storedCode || storedCode.expiresAt <= Date.now()) {
      throw new BadRequestException(
        'El codigo temporal no existe, expiro o ya fue utilizado.',
      );
    }

    return storedCode.accessToken;
  }

  cleanupExpiredCodes(): void {
    const now = Date.now();

    for (const [code, storedCode] of this.codes) {
      if (storedCode.expiresAt <= now) {
        this.codes.delete(code);
      }
    }
  }
}

export const AUTH_CODE_TTL_MS = authCodeTtlMs;
