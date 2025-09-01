import { FastifyReply, FastifyRequest } from 'fastify';
import jwt from 'jsonwebtoken';
import { User } from '../models/Users';

export async function authMiddleware(req: FastifyRequest, reply: FastifyReply) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return reply.code(401).send({ error: 'Unauthorized' });

    const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
    const user = await User.findById(payload.userId).populate('company');
    if (!user) return reply.code(401).send({ error: 'Invalid token' });

    (req as any).user = user;
  } catch (e) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
}
