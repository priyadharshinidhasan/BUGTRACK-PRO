const router = require('express').Router();
const c = require('../controllers/activityController');
const { protect } = require('../middleware/authMiddleware');
router.use(protect);
router.get('/', c.list);
module.exports = router;
