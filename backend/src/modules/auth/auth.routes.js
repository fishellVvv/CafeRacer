import { Router } from 'express';
import { issueCsrf } from '../../security/csrf.js';

export const authRouter = Router();
authRouter.get('/csrf', issueCsrf);
