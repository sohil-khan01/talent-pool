import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'acc_843uitjkgdu879578rtjjkdfdfjkmcvxhksdkl_access';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '30d';

export const generateToken = (payload, expiresIn = JWT_EXPIRE) => {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn,
    algorithm: 'HS512'
  });
};

export const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS512']
    });
  } catch (error) {
    console.error('Token verification failed:', error.message);
    return null;
  }
};

export const decodeToken = (token) => {
  try {
    return jwt.decode(token);
  } catch (error) {
    console.error('Token decode failed:', error.message);
    return null;
  }
};

export { JWT_SECRET, JWT_EXPIRE };
