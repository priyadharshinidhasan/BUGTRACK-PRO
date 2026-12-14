const router = require('express').Router();
const c = require('../controllers/commentController');
const v = require('../validators/issueValidators');
const validate = require('../middleware/validateRequest');
const { idParam } = require('../validators/common');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.patch('/:id', validate({ params: idParam, body: v.commentUpdate }), c.update);
router.delete('/:id', validate({ params: idParam }), c.remove);
module.exports = router;
