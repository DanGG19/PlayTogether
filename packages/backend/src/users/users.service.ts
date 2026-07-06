import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async upsertFromSpotify(
    profile: any,
    accessToken: string,
    refreshToken: string,
    expiresIn: number,
  ): Promise<User> {
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + expiresIn);

    let user = await this.userRepository.findOne({
      where: { spotifyId: profile.id },
    });

    if (user) {
      user.accessToken = accessToken;
      user.refreshToken = refreshToken;
      user.tokenExpiresAt = expiresAt;
      user.displayName = profile.display_name || null;
      user.email = profile.email || null;
      user.country = profile.country || null;
      user.product = profile.product || null;
    } else {
      user = this.userRepository.create({
        spotifyId: profile.id,
        displayName: profile.display_name || null,
        email: profile.email || null,
        country: profile.country || null,
        product: profile.product || null,
        accessToken: accessToken,
        refreshToken: refreshToken,
        tokenExpiresAt: expiresAt,
      });
    }

    return this.userRepository.save(user);
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }
}