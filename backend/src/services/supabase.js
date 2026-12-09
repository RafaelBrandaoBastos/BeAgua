import { createClient } from '@supabase/supabase-js';

/*
 * Clientes do Supabase, criados sob demanda (o servidor sobe mesmo sem Supabase; só as rotas de conta respondem 503).
 *  - admin(): chave service_role. Ignora o RLS e administra usuários. FICA SÓ AQUI, NUNCA vai ao navegador.
 *  - novoAnon(): chave anon, um cliente novo por uso (o login guarda a sessão dentro do cliente; não pode ser compartilhado).
 */
const opcoes = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

let injetado = null; // só para testes

function exigir(nome) {
  const v = process.env[nome];
  if (!v) throw Object.assign(new Error(`Servidor sem ${nome}: configure o Supabase no .env do backend.`), { status: 503 });
  return v;
}

let _admin = null;
export function admin() {
  if (injetado) return injetado.admin;
  _admin ??= createClient(exigir('SUPABASE_URL'), exigir('SUPABASE_SERVICE_ROLE_KEY'), opcoes);
  return _admin;
}

export function novoAnon() {
  if (injetado) return injetado.anon();
  return createClient(exigir('SUPABASE_URL'), exigir('SUPABASE_ANON_KEY'), opcoes);
}

export const BUCKET_AVATARES = 'avatares';

export const _injetar = (fakes) => {
  injetado = fakes;
};
