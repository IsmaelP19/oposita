// Development only. In production Nginx serves the client and proxies /api.
export default {
  '/api': { target: process.env['API_URL'] ?? 'http://localhost:3000', secure: false },
};
