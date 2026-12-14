const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { env } = require('./config/env');
const sanitize = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimitMiddleware');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin.split(','), credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitize);
  app.use('/api', apiLimiter);

  app.get('/api/v1/health', (req, res) => res.json({ success: true, message: 'BUGTRACK PRO API is running', data: { time: new Date().toISOString() } }));
  const v1 = express.Router();
  v1.use('/auth', require('./routes/authRoutes'));
  v1.use('/users', require('./routes/userRoutes'));
  v1.use('/projects', require('./routes/projectRoutes'));
  v1.use('/issues', require('./routes/issueRoutes'));
  v1.use('/comments', require('./routes/commentRoutes'));
  v1.use('/dashboard', require('./routes/dashboardRoutes'));
  v1.use('/sprints', require('./routes/sprintRoutes'));
  v1.use('/releases', require('./routes/releaseRoutes'));
  v1.use('/notifications', require('./routes/notificationRoutes'));
  v1.use('/analytics', require('./routes/analyticsRoutes'));
  v1.use('/reports', require('./routes/reportRoutes'));
  v1.use('/sla', require('./routes/slaRoutes'));
  v1.use('/activity', require('./routes/activityRoutes'));
  v1.use('/settings', require('./routes/settingsRoutes'));
  v1.use('/discussions', require('./routes/discussionRoutes'));
  v1.use('/', require('./routes/searchRoutes'));
  app.use('/api/v1', v1);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
