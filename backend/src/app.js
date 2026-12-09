import express from 'express';
import cors from 'cors';
import compression from 'compression';
import routes from './routes/index.js';
import path from 'path';
import { fileURLToPath } from 'url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(compression());
app.use(express.json({ limit: '1mb' })); // cabe a foto de perfil (até 500 KB em base64)
app.use('/api', routes);

// em produção a API também serve o site já compilado (frontend/dist)
app.use(express.static(dist));
app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));

export default app;
