import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { listCourses, getCourseById } from '../controllers/courseController.js';

const router = express.Router();

router.use(verifyToken);

router.get('/', listCourses);
router.get('/:id', getCourseById);

export default router;
