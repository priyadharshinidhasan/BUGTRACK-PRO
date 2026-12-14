const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');

const json = (message) => ({ success: false, message });
const skip = () => env.isTest;

const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 1500, standardHeaders: true, legacyHeaders: false, skip, message: json('Too many requests. Please slow down.') });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, skip, message: json('Too many attempts. Please try again in a few minutes.') });
module.exports = { apiLimiter, authLimiter };
