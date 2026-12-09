import bcrypt from 'bcrypt';
import { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError';
import { signToken } from '../../utils/jwt';
import { createUser, findUserByEmail } from './auth.repository';
import { loginSchema, signupSchema } from './auth.schema';

const SALT_ROUNDS = 12;

function toPublicUser(user: { id: number; name: string; email: string }) {
  return { id: user.id, name: user.name, email: user.email };
}

export async function signup(req: Request, res: Response) {
  const input = signupSchema.parse(req.body);

  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const user = await createUser(input.name, input.email, passwordHash);
  const token = signToken({ userId: user.id, email: user.email });

  res.status(201).json({ token, user: toPublicUser(user) });
}

export async function login(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);

  const user = await findUserByEmail(input.email);
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password_hash);
  if (!passwordMatches) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const token = signToken({ userId: user.id, email: user.email });
  res.json({ token, user: toPublicUser(user) });
}
