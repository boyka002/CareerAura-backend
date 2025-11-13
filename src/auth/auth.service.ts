import { Injectable, ConflictException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { SyncUserDto } from './dto/auth.dto';
import { User } from '../users/schemas/user.schema';

@Injectable()
export class AuthService {
  constructor(private readonly usersService: UsersService) {}

  async syncUser(
    firebaseUid: string,
    email: string,
    syncUserDto: SyncUserDto,
  ): Promise<{ user: User; isNewUser: boolean }> {
    // Check if user already exists
    let user = await this.usersService.findByFirebaseUid(firebaseUid);
    
    if (user) {
      // Update last login time
      await this.usersService.updateLastLogin(firebaseUid);
      return { user, isNewUser: false };
    }

    // Check if username is already taken
    const existingUsername = await this.usersService.findByUsername(syncUserDto.username);
    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }

    // Create new user (handle race conditions gracefully)
    try {
      user = await this.usersService.create(firebaseUid, email, syncUserDto);
      return { user, isNewUser: true };
    } catch (err: any) {
      // Handle duplicate key errors that can occur if two syncs race
      if (err?.code === 11000) {
        // If it's a duplicate on firebaseUid, fetch and return the existing user
        if (err?.keyPattern?.firebaseUid) {
          const existing = await this.usersService.findByFirebaseUid(firebaseUid);
          if (existing) {
            await this.usersService.updateLastLogin(firebaseUid);
            return { user: existing, isNewUser: false };
          }
        }
        // If it's a duplicate on username, keep consistent error message
        if (err?.keyPattern?.username) {
          throw new ConflictException('Username already taken');
        }
      }
      throw err;
    }
  }

  async validateUser(firebaseUid: string): Promise<User | null> {
    return this.usersService.findByFirebaseUid(firebaseUid);
  }
}
