const router = require('express').Router();
const c = require('../controllers/sprintController');
const validate = require('../middleware/validateRequest');
const { idParam } = require('../validators/common');
const { protect } = require('../middleware/authMiddleware');
const { requirePermission } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/', c.list);
router.post('/', requirePermission('sprint:manage'), validate({ body: c.schemas.create }), c.create);
router.get('/:id', validate({ params: idParam }), c.get);
router.patch('/:id', requirePermission('sprint:manage'), validate({ params: idParam, body: c.schemas.update }), c.update);
router.post('/:id/start', requirePermission('sprint:manage'), validate({ params: idParam }), c.start);
router.post('/:id/complete', requirePermission('sprint:manage'), validate({ params: idParam, body: c.schemas.complete }), c.complete);
router.post('/:id/issues', requirePermission('sprint:manage'), validate({ params: idParam, body: c.schemas.issues }), c.modifyIssues);
module.exports = router;
