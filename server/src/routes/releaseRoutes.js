const router = require('express').Router();
const c = require('../controllers/releaseController');
const validate = require('../middleware/validateRequest');
const { idParam } = require('../validators/common');
const { protect } = require('../middleware/authMiddleware');
const { requirePermission } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/', c.list);
router.post('/', requirePermission('release:manage'), validate({ body: c.schemas.create }), c.create);
router.get('/:id', validate({ params: idParam }), c.get);
router.patch('/:id', requirePermission('release:manage'), validate({ params: idParam, body: c.schemas.update }), c.update);
router.delete('/:id', requirePermission('release:manage'), validate({ params: idParam }), c.remove);
router.post('/:id/issues', requirePermission('release:manage'), validate({ params: idParam, body: c.schemas.issues }), c.modifyIssues);
router.post('/:id/generate-notes', requirePermission('release:manage'), validate({ params: idParam, body: c.schemas.notes }), c.generateNotes);
router.post('/:id/complete', requirePermission('release:manage'), validate({ params: idParam, body: c.schemas.complete }), c.complete);
module.exports = router;
