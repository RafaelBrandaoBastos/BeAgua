import { Router } from 'express';
import { relatorio as analiseRelatorio, endereco as analiseEndereco, geocodificarEndereco, jardins as analiseJardins, info as analiseInfo, testar as analiseTestar } from '../controllers/analiseController.js';
import { health } from '../controllers/healthController.js';
import { listar, atualizar, mapa, rede, cursos, bairros } from '../controllers/dadosController.js';
import { criar, disponivel, esqueci, login, redefinir, renovarSessao } from '../controllers/authController.js';
import { alterarSenha, alterarUsuario, apagarChave, apagarFoto, conta, enviarFoto, guardarChave } from '../controllers/contaController.js';
import { autenticar } from '../middleware/autenticar.js';
import { limitar } from '../services/limite.js';

const router = Router();
const MIN = 60_000;
// em desenvolvimento os limites são 20x maiores, para não travar os testes; em produção (NODE_ENV=production) valem os normais
const FOLGA = process.env.NODE_ENV === 'production' ? 1 : 20;
const lim = (o) => limitar({ ...o, max: o.max * FOLGA });

// ---- públicas ----
router.get('/health', health);
router.get('/auth/usuario-disponivel', lim({ nome: 'disp', janelaMs: MIN, max: 30 }), disponivel);
router.post('/auth/criar-conta', lim({ nome: 'criar', janelaMs: 60 * MIN, max: 5 }), criar);
router.post('/auth/entrar', lim({ nome: 'entrar', janelaMs: 15 * MIN, max: 10 }), login);
router.post('/auth/renovar', lim({ nome: 'renovar', janelaMs: MIN, max: 30 }), renovarSessao);
router.post('/auth/esqueci-senha', lim({ nome: 'esqueci', janelaMs: 15 * MIN, max: 3 }), esqueci);
router.post('/auth/redefinir-senha', lim({ nome: 'redefinir', janelaMs: 15 * MIN, max: 8 }), redefinir);

// ---- tudo daqui para baixo exige usuário autenticado ----
router.use(autenticar);

router.get('/conta', conta);
router.patch('/conta', alterarUsuario);
router.put('/conta/foto', enviarFoto);
router.delete('/conta/foto', apagarFoto);
router.put('/conta/senha', lim({ nome: 'senha', janelaMs: 15 * MIN, max: 8, chave: (r) => r.usuario.id }), alterarSenha);
router.put('/conta/chave-ia', guardarChave);
router.delete('/conta/chave-ia', apagarChave);

router.get('/dados', listar);
router.get('/dados/mapa', mapa);
router.get('/dados/rede', rede);
router.get('/dados/cursos', cursos);
router.get('/dados/bairros', bairros);
router.get('/analise/info', analiseInfo);
router.get('/analise/jardins', analiseJardins);
router.get('/analise/geocodificar', geocodificarEndereco);
router.get('/analise/endereco', analiseEndereco);
router.get('/analise/relatorio', analiseRelatorio);
router.post('/analise/testar-chave', analiseTestar);
router.post('/dados/atualizar', atualizar);

export default router;
