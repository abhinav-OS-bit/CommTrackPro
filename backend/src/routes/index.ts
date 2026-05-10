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
import jobsRouter from './jobs';
import forecastRouter from './forecast';
import teamRouter from './team';
import billingRouter from './billing';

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
router.use('/jobs', jobsRouter);
router.use('/forecast', forecastRouter);
router.use('/team', teamRouter);
router.use('/billing', billingRouter);

export default router;

