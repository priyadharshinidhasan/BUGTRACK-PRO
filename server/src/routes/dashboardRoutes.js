const router = require('express').Router();
const c = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');
router.use(protect);
router.get('/overview', c.overview);
router.get('/trends', c.trends);
router.get('/workload', c.workload);
module.exports = router;
