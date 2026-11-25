import express from 'express';

import { UserController } from '../controllers';
import { asyncHandler } from '../../../../shared';
import { getAuthUserId } from '../../../../middlewares';

const userRouter = express.Router();

userRouter.get('/me', asyncHandler(async (req, res) => {
  const response = await new UserController().getMe(getAuthUserId(req));
  res.status(200).json(response);
}));

userRouter.get('/me/keys', asyncHandler(async (req, res) => {
  const response = await new UserController().getMyKeys(getAuthUserId(req));
  res.status(200).json(response);
}));

userRouter.put('/me/keys', asyncHandler(async (req, res) => {
  const response = await new UserController().setMyKeys(req.body, getAuthUserId(req));
  res.status(200).json(response);
}));

export default userRouter;
