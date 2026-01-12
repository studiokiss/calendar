import type { Request, Response } from 'express';

// Apache-style 404 response to mask the application
const APACHE_404 = `<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML 2.0//EN">
<html><head>
<title>404 Not Found</title>
</head><body>
<h1>Not Found</h1>
<p>The requested URL was not found on this server.</p>
</body></html>
`;

export function notFoundHandler(_req: Request, res: Response): void {
  res
    .status(404)
    .set('Content-Type', 'text/html; charset=iso-8859-1')
    .send(APACHE_404);
}
