import express from 'express';
import cors from 'cors';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import auctionRoutes from './routes/auctionRoutes.js';
import playerRoutes from './routes/playerRoutes.js';
import liveRoutes from './routes/liveRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', auctionRoutes);
app.use('/api', playerRoutes);
app.use('/api/auctions', liveRoutes);
app.use('/api/admin', adminRoutes);
const dist = new URL('../../client/dist/', import.meta.url);
app.use(express.static(decodeURIComponent(dist.pathname)));
app.get(/^(?!\/api\/).*/, (req, res, next) => res.sendFile('index.html', { root: decodeURIComponent(dist.pathname) }, (err) => err && next()));
app.use(notFound);
app.use(errorHandler);

export default app;

