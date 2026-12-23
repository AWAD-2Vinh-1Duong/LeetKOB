/**
 * POST /auth/login (auth-and-lab-access.md section 1).
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ token: string, tokenType: 'Bearer', expiresIn: number }>}
 */
export function login(api, credentials) {
  return api.request('POST', '/auth/login', { body: credentials });
}
