import express from 'express';
import {
  createLorePin,
  getLorePins,
  getLorePinDetail,
  voteLorePin,
  flagLorePin,
  getLorePinsByCategory,
} from '../controllers/lorePinController.js';

const router = express.Router();

// POST - Create new lore pin
router.post('/', createLorePin);

// GET - Get all lore pins with filters
router.get('/', getLorePins);

// GET - Get lore pins by category
router.get('/category/:category', getLorePinsByCategory);

// GET - Get single lore pin
router.get('/:id', getLorePinDetail);

// POST - Vote on lore pin
router.post('/:id/vote', voteLorePin);

// POST - Flag lore pin
router.post('/:id/flag', flagLorePin);

export default router;
