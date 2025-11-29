import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { StringValue } from 'ms';

export const parseAdminTokenExpiresIn = (value?: string): StringValue | number => {
  if (!value) {
    return '2h';
  }

  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }

  return trimmed as StringValue;
};

interface AdminCredentials {
  username: string;
  password: string;
  jwtSecret: string;
  tokenExpiresIn: StringValue | number;
}

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  private get credentials(): AdminCredentials {
    return {
      username: this.configService.get<string>('admin.username') || 'admin',
      password: this.configService.get<string>('admin.password') || 'change-me',
      jwtSecret: this.configService.get<string>('admin.jwtSecret'),
      tokenExpiresIn: parseAdminTokenExpiresIn(
        this.configService.get<string>('admin.tokenExpiresIn'),
      ),
    };
  }

  async validateCredentials(username: string, password: string): Promise<boolean> {
    const creds = this.credentials;
    return username === creds.username && password === creds.password;
  }

  async login(
    username: string,
    password: string,
  ): Promise<{ token: string; expiresIn: string }> {
    const isValid = await this.validateCredentials(username, password);
    if (!isValid) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    const payload = {
      sub: 'careeraura-admin',
      username,
    };

    const token = await this.jwtService.signAsync(payload, {
      secret: this.credentials.jwtSecret,
      expiresIn: this.credentials.tokenExpiresIn,
    });

    const expiresIn =
      typeof this.credentials.tokenExpiresIn === 'number'
        ? `${this.credentials.tokenExpiresIn}`
        : this.credentials.tokenExpiresIn;

    return {
      token,
      expiresIn,
    };
  }

  async verifyToken(token: string): Promise<{ username: string }> {
    try {
      const decoded = await this.jwtService.verifyAsync(token, {
        secret: this.credentials.jwtSecret,
      });
      return { username: decoded.username };
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired admin token');
    }
  }
}
