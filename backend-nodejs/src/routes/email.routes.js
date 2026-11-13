const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.get('/templates', (req, res) => {
  res.json({ message: 'Get templates', status: 'placeholder' });
});

router.post('/send-bulk', (req, res) => {
  res.json({ message: 'Send bulk email', status: 'placeholder' });
});

module.exports = router;
