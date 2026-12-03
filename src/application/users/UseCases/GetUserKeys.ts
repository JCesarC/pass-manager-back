import { UserKeys } from '../../../domain/users/interfaces';
import { IUserRepository } from '../../../domain/users/repository/IUserRepository';
import { KeysNotSetError } from '../../shared';

export class GetUserKeysUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(userId: string): Promise<UserKeys> {
    const keys = await this.userRepository.getKeys(userId);
    if (!keys) throw new KeysNotSetError();
    return keys;
  }
}
