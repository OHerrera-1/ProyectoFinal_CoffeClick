const express = require('express');
const router = express.Router();
const { login, yo } = require('../controllers/authController');
const { autenticar } = require('../middlewares/auth');

router.post('/login', login);
router.get('/me', autenticar, yo);

module.exports = router;
