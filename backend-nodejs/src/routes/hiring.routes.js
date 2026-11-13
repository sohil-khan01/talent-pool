const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.get('/progress/:jobId', (req, res) => {
  res.json({ message: 'Get hiring progress', status: 'placeholder' });
});

router.put('/progress/:progressId/advance', (req, res) => {
  res.json({ message: 'Advance candidate', status: 'placeholder' });
});

module.exports = router;
