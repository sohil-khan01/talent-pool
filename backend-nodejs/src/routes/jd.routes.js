const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.post('/optimize', (req, res) => {
  res.json({ message: 'Optimize JD', status: 'placeholder' });
});

router.get('/all', (req, res) => {
  res.json({ message: 'All JDs', status: 'placeholder' });
});

module.exports = router;
