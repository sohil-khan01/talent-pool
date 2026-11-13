const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.get('/questions', (req, res) => {
  res.json({ message: 'Get questions', status: 'placeholder' });
});

router.post('/results', (req, res) => {
  res.json({ message: 'Submit result', status: 'placeholder' });
});

module.exports = router;
