const router = require('express').Router();
const c = require('../controllers/issueController');
const cc = require('../controllers/commentController');
const v = require('../validators/issueValidators');
const validate = require('../middleware/validateRequest');
const { idParam, objectId, z } = require('../validators/common');
const { protect } = require('../middleware/authMiddleware');
const { requirePermission } = require('../middleware/roleMiddleware');
const { upload } = require('../middleware/upload');

router.use(protect);
router.get('/', validate({ query: v.list }), c.list);
router.post('/', requirePermission('issue:create'), validate({ body: v.create }), c.create);
router.post('/bulk-update', requirePermission('issue:bulk'), validate({ body: v.bulk }), c.bulkUpdate);
router.get('/duplicates', c.duplicates);
router.post('/suggest-priority', validate({ body: v.suggestPriority }), c.suggestPriority);

router.get('/:id', validate({ params: idParam }), c.get);
router.patch('/:id', validate({ params: idParam, body: v.update }), c.update);
router.delete('/:id', requirePermission('issue:delete'), validate({ params: idParam }), c.remove);
router.patch('/:id/status', validate({ params: idParam, body: v.status }), c.changeStatus);
router.patch('/:id/assign', requirePermission('issue:assign'), validate({ params: idParam, body: v.assign }), c.assign);
router.get('/:id/history', validate({ params: idParam }), c.history);
router.post('/:id/watch', validate({ params: idParam }), c.watch);
router.delete('/:id/watch', validate({ params: idParam }), c.watch);
router.post('/:id/links', validate({ params: idParam, body: v.link }), c.addLink);
router.delete('/:id/links/:otherId', validate({ params: z.object({ id: objectId, otherId: objectId }) }), c.removeLink);

const attParams = z.object({ id: objectId, attachmentId: objectId });
router.post('/:id/attachments', validate({ params: idParam }), upload.array('files', 5), c.addAttachments);
router.get('/:id/attachments/:attachmentId', validate({ params: attParams }), c.downloadAttachment);
router.delete('/:id/attachments/:attachmentId', validate({ params: attParams }), c.removeAttachment);

router.get('/:id/comments', validate({ params: idParam }), cc.list);
router.post('/:id/comments', requirePermission('comment:create'), validate({ params: idParam, body: v.comment }), cc.create);
module.exports = router;
