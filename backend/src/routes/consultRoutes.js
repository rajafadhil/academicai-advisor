import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import {
    createConsultation,
    getMyConsultationHistory,
    getConsultationById,
} from '../controllers/consultController.js';

const router = express.Router();

router.use(verifyToken);

router.post('/', createConsultation);
router.get('/history', getMyConsultationHistory);
router.get('/:id', getConsultationById);

export default router;
