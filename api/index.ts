import type { Request, Response } from 'express';
import { getServerlessApp } from '../server/app.ts';

export default async function handler(req: Request, res: Response) {
  const rawUrl = req.url || '/api';
  const parsed = new URL(rawUrl, 'http://localhost');
  const pathParam = parsed.searchParams.get('__path');
  if (pathParam !== null) {
    parsed.searchParams.delete('__path');
    const qs = parsed.searchParams.toString();
    const cleanedPath = pathParam.replace(/^\/+/, '');
    if (cleanedPath.startsWith('uploads/')) {
      req.url = `/${cleanedPath}${qs ? `?${qs}` : ''}`;
    } else if (cleanedPath) {
      req.url = `/api/${cleanedPath}${qs ? `?${qs}` : ''}`;
    } else {
      req.url = `/api${qs ? `?${qs}` : ''}`;
    }
  }
  const app = await getServerlessApp();
  return app(req, res);
}
