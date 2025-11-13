import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AdminGuard implements CanActivate {
  private readonly adminEmails: string[];

  constructor(private configService: ConfigService) {
    // TODO: Move admin emails to environment variables
    this.adminEmails = [
      'admin@careeraura.com',
      'support@careeraura.com',
      // Add more admin emails as needed
    ];
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.email) {
      throw new ForbiddenException('Access denied: User not authenticated');
    }

    if (!this.adminEmails.includes(user.email)) {
      throw new ForbiddenException('Access denied: Admin privileges required');
    }

    return true;
  }
}
