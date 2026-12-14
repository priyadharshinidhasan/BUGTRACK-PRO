const router = require('express').Router();
const c = require('../controllers/settingsController');
const validate = require('../middleware/validateRequest');
const { protect } = require('../middleware/authMiddleware');
const { requirePermission } = require('../middleware/roleMiddleware');
router.use(protect);
router.get('/', c.get);
router.patch('/organization', requirePermission('settings:manage'), validate({ body: c.schemas.org }), c.updateOrganization);
module.exports = router;
