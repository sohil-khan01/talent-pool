import jwt from 'jsonwebtoken';
import { IJWTPayload } from '@types/index';

const JWT_SECRET = process.env.JWT_SECRET || 'yourSecretKeyForEncryptionMustBeVeryLongAndStrongyourapikeyhasstobeeeeeeeemorreeeeeeseeeeecccccrrrratteee';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '24h';

export const generateToken = (payload: Partial<IJWTPayload>): string => {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRE,
    algorithm: 'HS512'
  });
};

export const verifyToken = (token: string): IJWTPayload | null => {
  try {
    return jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS512']
    }) as IJWTPayload;
  } catch (error) {
    console.error('Token verification failed:', error instanceof Error ? error.message : error);
    return null;
  }
};

export const decodeToken = (token: string): IJWTPayload | null => {
  try {
    return jwt.decode(token) as IJWTPayload;
  } catch (error) {
    console.error('Token decode failed:', error instanceof Error ? error.message : error);
    return null;
  }
};

export { JWT_SECRET, JWT_EXPIRE };
