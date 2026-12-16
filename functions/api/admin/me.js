import { adminOk } from '../../lib/adminAuth.js';

export async function onRequestGet({ data }) {
  return adminOk({ user: data.adminSession });
}
