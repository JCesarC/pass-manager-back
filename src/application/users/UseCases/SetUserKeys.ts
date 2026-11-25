import { UserKeys } from '../../../domain/users/interfaces';
import { IUserRepository } from '../../../domain/users/repository/IUserRepository';
import { ConflictError } from '../../shared';

export class SetUserKeysUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(userId: string, keys: UserKeys): Promise<UserKeys> {
    const stored = await this.userRepository.setKeysIfMissing(userId, keys);
    if (!stored) throw new ConflictError('Encryption keys are already set for this account.');
    return keys;
  }
}
