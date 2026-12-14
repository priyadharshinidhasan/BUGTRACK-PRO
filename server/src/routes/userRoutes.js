const router = require('express').Router();
const c = require('../controllers/userController');
const validate = require('../middleware/validateRequest');
const { idParam } = require('../validators/common');
const { protect } = require('../middleware/authMiddleware');
const { requirePermission } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/', validate({ query: c.schemas.list }), c.list);
router.post('/', requirePermission('user:manage'), validate({ body: c.schemas.create }), c.create);
router.get('/:id', validate({ params: idParam }), c.get);
router.patch('/:id', requirePermission('user:manage'), validate({ params: idParam, body: c.schemas.update }), c.update);
router.patch('/:id/status', requirePermission('user:manage'), validate({ params: idParam, body: c.schemas.status }), c.setStatus);
module.exports = router;
