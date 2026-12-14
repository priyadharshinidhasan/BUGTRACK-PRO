const router = require('express').Router();
const c = require('../controllers/authController');
const v = require('../validators/authValidators');
const validate = require('../middleware/validateRequest');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimitMiddleware');

router.post('/register', authLimiter, validate({ body: v.register }), c.register);
router.post('/login', authLimiter, validate({ body: v.login }), c.login);
router.post('/logout', protect, c.logout);
router.post('/forgot-password', authLimiter, validate({ body: v.forgot }), c.forgotPassword);
router.post('/reset-password', authLimiter, validate({ body: v.reset }), c.resetPassword);
router.get('/me', protect, c.me);
router.patch('/me', protect, validate({ body: v.profile }), c.updateProfile);
router.patch('/change-password', protect, authLimiter, validate({ body: v.changePassword }), c.changePassword);
module.exports = router;
