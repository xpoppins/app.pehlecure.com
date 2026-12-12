const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const aiController = require('../controllers/aiController');

router.use(protect);

// Anonymised 2-sentence daily diet coaching insight
router.post('/food-insight', aiController.getFoodInsight);

module.exports = router;
