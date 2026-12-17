const verifyToken = require('./verifytoken');

const requireRole = (...roles) => [verifyToken, (req, res, next) => {
  if (!roles.includes(Number(req.user?.role))) {
    return res.status(403).json({ message: 'You are not allowed to access this resource' });
  }
  next();
}];

module.exports = requireRole;
