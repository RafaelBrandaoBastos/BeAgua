const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export async function getHealth() {
  const res = await fetch(`${BASE_URL}/health`);
  if (!res.ok) throw new Error('Falha na API');
  return res.json();
}
