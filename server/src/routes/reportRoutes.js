const router = require('express').Router();
const c = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { requirePermission } = require('../middleware/roleMiddleware');
router.use(protect, requirePermission('report:view'));
router.get('/types', c.types);
router.get('/export', c.export);
router.get('/', c.generate);
module.exports = router;
