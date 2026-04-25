import { Router } from 'express';
import authRouter from './auth';
import onboardingRouter from './onboarding';
import carriersRouter from './carriers';
import policiesRouter from './policies';
import dashboardRouter from './dashboard';
import statementsRouter from './statements';
import transactionsRouter from './transactions';
import missingPaymentsRouter from './missing-payments';
import producersRouter from './producers';
import reportsRouter from './reports';

const router = Router();

router.use('/auth', authRouter);
router.use('/onboarding', onboardingRouter);
router.use('/carriers', carriersRouter);
router.use('/policies', policiesRouter);
router.use('/dashboard', dashboardRouter);
router.use('/statements', statementsRouter);
router.use('/transactions', transactionsRouter);
router.use('/missing-payments', missingPaymentsRouter);
router.use('/producers', producersRouter);
router.use('/reports', reportsRouter);

export default router;
