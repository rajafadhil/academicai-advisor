import express from 'express';
import { verifyToken, verifyRole } from '../middlewares/authMiddleware.js';
import {
    getDashboardStats,
    listAllConsultations,
    getAdminConsultationDetail,
    updateConsultationStatus,
    createCourse,
    updateCourse,
    deleteCourse,
} from '../controllers/adminController.js';

const router = express.Router();

// Protect all /api/admin/* endpoints with JWT + ADMIN role check (NFR-01 / TC-03)
router.use(verifyToken, verifyRole('ADMIN'));

router.get('/dashboard/stats', getDashboardStats);
router.get('/consultations', listAllConsultations);
router.get('/consultations/:id', getAdminConsultationDetail);
router.patch('/consultations/:id/status', updateConsultationStatus);

router.post('/courses', createCourse);
router.put('/courses/:id', updateCourse);
router.delete('/courses/:id', deleteCourse);

export default router;
