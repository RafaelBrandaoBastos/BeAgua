import express from 'express';
import cors from 'cors';
import compression from 'compression';
import routes from './routes/index.js';

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(compression());
app.use(express.json({ limit: '1mb' })); // cabe a foto de perfil (até 500 KB em base64)
app.use('/api', routes);

export default app;
