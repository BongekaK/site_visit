import { Router } from 'express';
import { body } from 'express-validator';
import { createVisit, getVisits } from '../controllers/visitController';

const router = Router();

router.post(
  '/',
  [
    body('siteName')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Site name is required and must be a string'),
    body('technicianName')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Technician name is required and must be a string'),
    body('visitDateTime')
      .isISO8601()
      .withMessage('Visit date and time must be a valid ISO 8601 timestamp'),
    body('status')
      .isIn(['COMPLETED', 'ISSUE_FOUND'])
      .withMessage('Status must be either COMPLETED or ISSUE_FOUND'),
    body('notes')
      .optional()
      .isString()
      .withMessage('Notes must be a string if provided')
  ],
  createVisit
);

router.get('/', getVisits);

export default router;
