import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import authRoutes from './routes/authRoutes';
import webhookRoutes from './routes/webhook';
import messageRoutes from './routes/message';
import whatsappRoutes from './routes/whatsapp';
import contactsRoutes from './routes/contacts';

dotenv.config();

const app = Fastify({ logger: true });

/** Plugins globaux */
app.register(cors, {
  origin: true, // ou ['http://localhost:3000'] pour restreindre
  methods: ['GET','POST','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
  credentials: true,
});
app.register(helmet);
app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

/** Routes (préfixes clairs) */
app.register(webhookRoutes,  { prefix: '/api' });
app.register(messageRoutes,  { prefix: '/api/messages' });
app.register(authRoutes,     { prefix: '/api/auth' });
app.register(whatsappRoutes, { prefix: '/api/whatsapp' });
app.register(contactsRoutes, { prefix: '/api/contacts' });

/** Ping */
app.get('/', async () => ({ status: 'Backend is running 🚀' }));

/** Boot */
const start = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/whatsapp_platform');
    await app.listen({ port: Number(process.env.PORT) || 4000, host: '0.0.0.0' });
    console.log('✅ Server running on http://localhost:4000');
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
