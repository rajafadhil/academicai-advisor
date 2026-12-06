import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { getMyProfile, updateMyProfile, getMyStudyPath } from '../controllers/studentController.js';

const router = express.Router();

router.use(verifyToken);

router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);
router.get('/me/study-path', getMyStudyPath);

export default router;
