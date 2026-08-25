import { Router } from 'express';
import { body, param } from 'express-validator';
import { 
  createVisit, 
  getVisits, 
  getWeeklySummary, 
  updateVisit, 
  getVisitHistory 
} from '../controllers/visitController';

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
      .withMessage('Notes must be a string if provided'),
    body('idempotencyKey')
      .optional()
      .isString()
      .withMessage('Idempotency key must be a string if provided')
  ],
  createVisit
);

router.get('/', getVisits);
router.get('/summary', getWeeklySummary);
router.get('/reports/weekly-summary', getWeeklySummary);

const updateValidations = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Visit ID must be a positive integer'),
  body('status')
    .optional()
    .isIn(['COMPLETED', 'ISSUE_FOUND'])
    .withMessage('Status must be either COMPLETED or ISSUE_FOUND'),
  body('notes')
    .optional()
    .isString()
    .withMessage('Notes must be a string if provided'),
  body('changedBy')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Changed by must be a non-empty string if provided'),
  body('reason')
    .optional()
    .isString()
    .trim()
    .withMessage('Reason must be a string if provided')
];

router.patch('/:id', updateValidations, updateVisit);
router.put('/:id', updateValidations, updateVisit);
router.get('/:id/history', [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Visit ID must be a positive integer')
], getVisitHistory);

export default router;

