import mongoose from 'mongoose';

import UserModel from '../models/UserSchema';

import { IUserResponseModel, IUserModel, UserKeys } from '../../../../../../domain/users/interfaces';
import { IUserRepository } from '../../../../../../domain/users/repository/IUserRepository';
import { injectable } from 'inversify';

const PRIVATE_FIELDS = {
  __v: 0,
  authVerifier: 0,
  kdf: 0,
  protectedUserKey: 0,
  failedLoginAttempts: 0,
  lockUntil: 0,
};

@injectable()
export class UserRepository implements IUserRepository{
  async getAll(): Promise<IUserResponseModel[] | null> {
    return await UserModel.find({});
  };

  async getById(id: string): Promise<IUserResponseModel | null> {
    return await UserModel.findById(id);
  }

  async create(userData: IUserModel): Promise<IUserResponseModel> {
    return await UserModel.create(userData);
  }

  async update(id: string, entity: any): Promise<IUserResponseModel | null> {
    return await UserModel.findByIdAndUpdate(id, entity, { new: true });
  }

  async delete(id:string): Promise<any> {
    return await UserModel.findByIdAndDelete(id);
  };

  async countDocuments(): Promise<number> {
    return await UserModel.countDocuments();
  }
  async getUserById(_id: string): Promise<IUserModel | null>{
    const objectId = new mongoose.Types.ObjectId(_id);
    return UserModel.findOne({ _id: objectId });
  }

  async getUserByEmail(email: string): Promise<IUserResponseModel | null>{
    return await UserModel.findOne({ email });
  }

  async getFilteredUserData(_id: string): Promise<IUserResponseModel | null>{
    return await UserModel.findById(_id, PRIVATE_FIELDS);
  }

  async registerFailedLogin(_id: string, maxAttempts: number, lockMinutes: number): Promise<void> {
    const user = await UserModel.findByIdAndUpdate(
      _id,
      { $inc: { failedLoginAttempts: 1 } },
      { new: true, projection: { failedLoginAttempts: 1 } },
    );

    if (user && (user.failedLoginAttempts ?? 0) >= maxAttempts) {
      await UserModel.updateOne(
        { _id },
        { $set: { failedLoginAttempts: 0, lockUntil: new Date(Date.now() + lockMinutes * 60_000) } },
      );
    }
  }

  async getKeys(_id: string): Promise<UserKeys | null> {
    const user = await UserModel.findById(_id, { kdf: 1, protectedUserKey: 1 }).lean();
    return user?.kdf && user.protectedUserKey
      ? { kdf: user.kdf, protectedUserKey: user.protectedUserKey }
      : null;
  }

  async setKeysIfMissing(_id: string, keys: UserKeys): Promise<boolean> {
    const result = await UserModel.updateOne(
      { _id, protectedUserKey: { $exists: false } },
      { $set: keys },
    );
    return result.modifiedCount === 1;
  }

  async resetFailedLogins(_id: string): Promise<void> {
    await UserModel.updateOne({ _id }, { $set: { failedLoginAttempts: 0, lockUntil: null } });
  }
}
