import { Router, type Request, type Response, type NextFunction } from 'express';
import { parseSignedRequest } from './signed-request';
import { metaComplianceService, metaAppSecrets } from './meta-compliance.service';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { config } from '../../config/index';

/**
 * Public endpoints Meta calls (no Voxera login). Register in the Meta app dashboard:
 *   Data deletion callback URL:  {API}/api/v1/meta/data-deletion
 *   Deauthorize callback URL:    {API}/api/v1/meta/deauthorize
 * Requests are trusted only when the signed_request verifies against our app secret.
 */
const router: Router = Router();

function verified(req: Request) {
  const signed = (req.body && (req.body.signed_request as string)) || '';
  const data = parseSignedRequest(signed, metaAppSecrets());
  if (!data?.user_id) throw new BadRequestError('Invalid signed_request');
  return String(data.user_id);
}

function statusUrl(code: string) {
  const web = (process.env.WEB_URL || process.env.APP_URL || config.corsOrigin || 'http://localhost:3000').split(',')[0]!.replace(/\/+$/, '');
  return `${web}/data-deletion?code=${encodeURIComponent(code)}`;
}

router.post('/data-deletion', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const request = await metaComplianceService.deleteData(verified(req));
    // Meta expects exactly this shape.
    res.json({ url: statusUrl(request.confirmationCode), confirmation_code: request.confirmationCode });
  } catch (err) {
    next(err);
  }
});

router.post('/deauthorize', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await metaComplianceService.deauthorize(verified(req));
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.get('/data-deletion/:code', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = String(req.params.code || '');
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(code)) throw new BadRequestError('Invalid confirmation code');
    const status = await metaComplianceService.status(code);
    if (!status) throw new NotFoundError('No request with that confirmation code');
    res.json({ success: true, data: status });
  } catch (err) {
    next(err);
  }
});

export default router;
