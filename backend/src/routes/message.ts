// src/routes/message.ts
import { FastifyInstance } from 'fastify';
import axios from 'axios';

import { authMiddleware } from '../middleware/auth';
import { WhatsAppConfig } from '../models/WhatsAppConfig';
import { Message } from '../models/Message';
import { Contact } from '../models/Contact';
import { normalizePhone } from '../utils/phone';

type SendBody = { to: string; message: string; country?: string };
type SendTplBody = { to: string; template: string; language: string; components?: any[]; country?: string };

export default async function messageRoutes(app: FastifyInstance) {
  // ---------------- SEND TEXT ----------------
  app.post('/send', { preHandler: [authMiddleware] }, async (req, reply) => {
    try {
      const { to, message, country } = req.body as SendBody;
      const user = (req as any).user;
      if (!to || !message) return reply.code(400).send({ error: 'to et message requis' });

      const config = await WhatsAppConfig.findOne({ company: user.company._id });
      if (!config) return reply.code(400).send({ error: 'WhatsApp non configuré pour cette entreprise' });

      const norm = normalizePhone(to, country);
      if (!norm.e164) return reply.code(400).send({ error: 'Numéro invalide (format international +...)' });
      const toForGraph = norm.e164.replace(/^\+/, '');

      const existing = await Contact.findOne({ company: user.company._id, phone: norm.e164 });
      if (existing?.optOut) return reply.code(403).send({ error: 'Ce contact est en opt-out' });

      const version = process.env.WA_GRAPH_VERSION || 'v22.0';
      const url = `https://graph.facebook.com/${version}/${config.phoneNumberId}/messages`;
      const payload = { messaging_product: 'whatsapp', to: toForGraph, type: 'text', text: { body: message } };

      const res = await axios.post(url, payload, {
        headers: { Authorization: `Bearer ${config.accessToken}`, 'Content-Type': 'application/json' },
        timeout: 15000,
        validateStatus: () => true,
      });

      const data: any = res.data || {};
      if (res.status >= 400) {
        const graphMsg = data?.error?.message || 'Erreur WhatsApp Cloud';
        await Message.create({
          // company: user.company._id,    // ⬅️ tu peux laisser vide si tu veux
          from: config.phoneNumberId ? `+${config.phoneNumberId}` : undefined,
          to: norm.e164,
          direction: 'out',
          type: 'text',
          text: message,
          status: 'failed',
          timestamp: new Date(),
          error: graphMsg,
        });
        return reply.code(502).send({ error: `Graph API ${res.status}: ${graphMsg}`, details: data });
      }

      const waId: string | undefined = data?.messages?.[0]?.id;
      await Message.create({
        // company: user.company._id,
        from: config.phoneNumberId ? `+${config.phoneNumberId}` : undefined,
        to: norm.e164,
        direction: 'out',
        type: 'text',
        text: message,
        waMessageId: waId,
        status: 'sent',
        timestamp: new Date(),
      });

      return reply.send({ success: true, messageId: waId, data });
    } catch (error: any) {
      app.log.error(error?.response?.data || error.message);
      return reply.code(500).send({ error: error?.response?.data || error.message || 'Erreur envoi' });
    }
  });

  // --------------- SEND TEMPLATE ---------------
  app.post('/send-template', { preHandler: [authMiddleware] }, async (req, reply) => {
    try {
      const { to, template, language, components = [], country } = req.body as SendTplBody;
      const user = (req as any).user;
      if (!to || !template || !language) return reply.code(400).send({ error: 'to, template, language requis' });

      const config = await WhatsAppConfig.findOne({ company: user.company._id });
      if (!config) return reply.code(400).send({ error: 'WhatsApp non configuré' });

      const norm = normalizePhone(to, country);
      if (!norm.e164) return reply.code(400).send({ error: 'Numéro invalide (format international +...)' });
      const toForGraph = norm.e164.replace(/^\+/, '');

      const version = process.env.WA_GRAPH_VERSION || 'v22.0';
      const url = `https://graph.facebook.com/${version}/${config.phoneNumberId}/messages`;

      const payload = {
        messaging_product: 'whatsapp',
        to: toForGraph,
        type: 'template',
        template: { name: template, language: { code: language }, components },
      };

      const res = await axios.post(url, payload, {
        headers: { Authorization: `Bearer ${config.accessToken}`, 'Content-Type': 'application/json' },
        timeout: 15000,
        validateStatus: () => true,
      });

      const data: any = res.data || {};
      if (res.status >= 400) {
        const graphMsg = data?.error?.message || 'Erreur WhatsApp Cloud';
        await Message.create({
          // company: user.company._id,
          from: config.phoneNumberId ? `+${config.phoneNumberId}` : undefined,
          to: norm.e164,
          direction: 'out',
          type: 'text',
          text: `[TEMPLATE:${template}]`,
          status: 'failed',
          timestamp: new Date(),
          error: graphMsg,
        });
        return reply.code(502).send({ error: `Graph API ${res.status}: ${graphMsg}`, details: data });
      }

      const waId: string | undefined = data?.messages?.[0]?.id;
      await Message.create({
        // company: user.company._id,
        from: config.phoneNumberId ? `+${config.phoneNumberId}` : undefined,
        to: norm.e164,
        direction: 'out',
        type: 'text',
        text: `[TEMPLATE:${template}]`,
        waMessageId: waId,
        status: 'sent',
        timestamp: new Date(),
      });

      return reply.send({ success: true, messageId: waId, data });
    } catch (error: any) {
      app.log.error(error?.response?.data || error.message);
      return reply.code(500).send({ error: error?.response?.data || error.message || 'Erreur template' });
    }
  });

  // --------------- THREADS (SANS company) ---------------
  app.get('/threads', { preHandler: [authMiddleware] }, async (_req, reply) => {
    const rows = await Message.aggregate([
      {
        $addFields: {
          peer: { $cond: [{ $eq: ['$direction', 'in'] }, '$from', '$to'] },
        },
      },
      { $sort: { timestamp: -1 } },
      {
        $group: {
          _id: '$peer',
          lastMessageAt: { $first: '$timestamp' },
          lastText: { $first: '$text' },
          lastDirection: { $first: '$direction' },
          lastStatus: { $first: '$status' },
          count: { $sum: 1 },
          unread: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$direction', 'in'] }, { $ne: ['$status', 'read'] }] },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          peer: '$_id',
          lastMessageAt: 1,
          lastText: 1,
          lastDirection: 1,
          lastStatus: 1,
          count: 1,
          unread: 1,
        },
      },
      { $sort: { lastMessageAt: -1 } },
    ]);

    reply.send({ items: rows });
  });

  // --------------- MESSAGES D’UN THREAD (SANS company) ---------------
  app.get('/thread/:peer', { preHandler: [authMiddleware] }, async (req, reply) => {
    const { peer } = req.params as any;
    const { limit = '200' } = req.query as any;
    const l = Math.min(Math.max(parseInt(limit, 10) || 200, 1), 500);

    const items = await Message.find({
      $or: [{ from: peer }, { to: peer }],
    })
      .sort({ timestamp: 1 })
      .limit(l);

    reply.send({ items });
  });

  // --------------- MARQUER LU (SANS company) ---------------
  app.post('/thread/:peer/mark-read', { preHandler: [authMiddleware] }, async (req, reply) => {
    const { peer } = req.params as any;

    await Message.updateMany(
      { from: peer, direction: 'in', status: { $ne: 'read' } },
      { $set: { status: 'read', viewed: true } }
    );

    reply.send({ ok: true });
  });

  // --------------- DEBUG: simuler inbound ---------------
  app.post('/_debug/inbound', async (req, reply) => {
    const { from, text, phoneNumberId } = req.body as {
      from: string;
      text?: string;
      phoneNumberId?: string;
    };
    if (!from) return reply.code(400).send({ error: '`from` requis' });

    const doc = await Message.create({
      from,
      to: phoneNumberId ? `+${phoneNumberId}` : undefined,
      direction: 'in',
      type: 'text',
      text: text ?? '(debug)',
      status: 'received',
      timestamp: new Date(),
      viewed: false,
    });
    reply.send(doc);
  });
}
