const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  // Check for JWT token in cookies first
  const token = req.cookies?.adminToken;
  
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'insurance-secret-key');
      req.adminId = decoded.adminId;
      return next();
    } catch (error) {
      // Token is invalid, clear it
      res.clearCookie('adminToken');
    }
  }
  
  // Fallback to session-based auth
  if (req.session && req.session.adminId) {
    return next();
  }
  
  res.redirect('/admin/login');
};

module.exports = authMiddleware;
