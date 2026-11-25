import { GetFilteredUserDataUseCase } from '../../users/UseCases';
import { AuthService } from '../services/AuthService';
import { RegisterUserInput } from '../AuthValidator';

import { IUserRepository } from '../../../domain/users/repository/IUserRepository';
import { USER_EXISTS_TYPES } from '../../../domain/shared/constants/AuthContants';

export class RegisterUserUseCase {
  private readonly authService = new AuthService();

  constructor(private readonly userRepository: IUserRepository) {}

  async execute(input: RegisterUserInput) {
    const { authHash, kdf, protectedUserKey, ...profile } = input;

    const userFound = await this.userRepository.getUserByEmail(profile.email);
    this.authService.validateUserExistsByEmail(userFound, profile.email, USER_EXISTS_TYPES.NOT_EXISTS);

    const created = await this.userRepository.create({
      ...profile,
      displayName: profile.displayName || profile.firstName,
      active: false,
      authVerifier: await this.authService.hashAuthHash(authHash),
      kdf,
      protectedUserKey,
    });

    const user = await new GetFilteredUserDataUseCase(this.userRepository).execute(created._id.toString());
    return { user };
  }
}
