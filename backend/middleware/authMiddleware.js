const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token == null) return res.status(401).json({ error: 'Unauthorized' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Forbidden' });
    // Backward compat: tokens without role are collectors
    if (!user.role) user.role = 'collector';
    req.user = user;
    next();
  });
};

const requireCollector = (req, res, next) => {
  if (req.user?.role !== 'collector') {
    return res.status(403).json({ error: 'Collector access required' });
  }
  next();
};

const requireMember = (req, res, next) => {
  if (req.user?.role !== 'member') {
    return res.status(403).json({ error: 'Member access required' });
  }
  next();
};

module.exports = {
  authenticateToken,
  requireCollector,
  requireMember,
};
