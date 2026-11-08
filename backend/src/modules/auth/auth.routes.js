import { Router, json } from 'express';
import { issueCsrf } from '../../security/csrf.js';
import { login, getSession } from './auth.controller.js';

export const authRouter = Router();
authRouter.get('/csrf', issueCsrf);
authRouter.get('/session', getSession);
authRouter.post('/login', json({ strict: false }), login);
