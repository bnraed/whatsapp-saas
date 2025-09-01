// src/routes/whatsapp.ts
import { FastifyInstance } from 'fastify';
import axios from 'axios';
import { authMiddleware } from '../middleware/auth';
import { WhatsAppConfig } from '../models/WhatsAppConfig';

function ensureNonEmpty(value: any, name: string) {
  if (!value || (typeof value === 'string' && value.trim() === '')) {
    throw new Error(`${name} requis`);
  }
}

function normalizeE164(raw: string) {
  const onlyDigits = String(raw || '').replace(/[^\d]/g, '');
  if (!onlyDigits) return { e164: null, msisdn: null };
  const e164 = onlyDigits.startsWith('0') ? null : `+${onlyDigits}`;
  const msisdn = onlyDigits.startsWith('0') ? null : onlyDigits;
  return { e164, msisdn };
}

export default async function whatsappRoutes(app: FastifyInstance) {
  const GRAPH_VERSION = process.env.WA_GRAPH_VERSION || 'v22.0';

  // GET /api/whatsapp/config
  app.get('/config', { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;
    const cfg = await WhatsAppConfig.findOne({ company: user.company._id }).lean();
    return reply.send({ config: cfg || null });
  });

  // POST /api/whatsapp/config
  app.post('/config', { preHandler: [authMiddleware] }, async (req, reply) => {
    try {
      const { businessId, phoneNumberId, accessToken } = req.body as any;
      const user = (req as any).user;

      ensureNonEmpty(businessId, 'businessId');
      ensureNonEmpty(phoneNumberId, 'phoneNumberId');
      ensureNonEmpty(accessToken, 'accessToken');

      const config = await WhatsAppConfig.findOneAndUpdate(
        { company: user.company._id },
        {
          businessId: String(businessId).trim(),
          phoneNumberId: String(phoneNumberId).trim(),
          accessToken: String(accessToken).trim(),
        },
        { new: true, upsert: true }
      );

      return reply.send({ success: true, message: 'Configuration WhatsApp enregistrée', config });
    } catch (e: any) {
      app.log.error(e);
      return reply.code(400).send({ error: e?.message || "Erreur lors de l’enregistrement de la configuration WhatsApp" });
    }
  });

  // POST /api/whatsapp/config/test
  app.post('/config/test', { preHandler: [authMiddleware] }, async (req, reply) => {
    try {
      const user = (req as any).user;
      const cfg = await WhatsAppConfig.findOne({ company: user.company._id });
      if (!cfg) return reply.code(400).send({ error: 'WhatsApp non configuré' });

      const url = `https://graph.facebook.com/${GRAPH_VERSION}/${cfg.phoneNumberId}`;
      const res = await axios.get(url, {
        headers: { Authorization: `Bearer ${cfg.accessToken}` },
        params: { fields: 'id,display_phone_number,quality_rating' },
        validateStatus: () => true,
        timeout: 15000,
      });

      const data: any = res.data || {}; // <-- cast
      if (res.status >= 400) {
        return reply.code(502).send({
          ok: false,
          status: res.status,
          error: data?.error?.message || 'Graph error',
          details: data,
        });
      }

      return reply.send({ ok: true, data });
    } catch (e: any) {
      app.log.error(e?.response?.data || e.message);
      return reply.code(500).send({ ok: false, error: e?.response?.data || e.message });
    }
  });

  // POST /api/whatsapp/send-template
  app.post('/send-template', { preHandler: [authMiddleware] }, async (req, reply) => {
    try {
      const { to, templateName = 'hello_world', lang = 'en_US', params = [] } = req.body as any;
      const user = (req as any).user;

      ensureNonEmpty(to, 'to');
      ensureNonEmpty(templateName, 'templateName');
      ensureNonEmpty(lang, 'lang');

      const config = await WhatsAppConfig.findOne({ company: user.company._id });
      if (!config) return reply.code(400).send({ error: 'WhatsApp non configuré' });

      const norm = normalizeE164(String(to));
      if (!norm.e164 || !norm.msisdn) {
        return reply.code(400).send({ error: 'Numéro invalide (format international +...)' });
      }

      const url = `https://graph.facebook.com/${GRAPH_VERSION}/${config.phoneNumberId}/messages`;

      const payload: any = {
        messaging_product: 'whatsapp',
        to: norm.msisdn, // sans "+"
        type: 'template',
        template: { name: templateName, language: { code: lang } },
      };

      if (Array.isArray(params) && params.length > 0) {
        payload.template.components = [
          { type: 'body', parameters: params.map((p: any) => ({ type: 'text', text: String(p ?? '') })) },
        ];
      }

      const res = await axios.post(url, payload, {
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
        validateStatus: () => true,
      });

      const data: any = res.data || {}; // <-- cast
      if (res.status >= 400) {
        const msg = data?.error?.message || 'Erreur WhatsApp Cloud';
        return reply.code(502).send({ error: msg, details: data });
      }

      return reply.send({ success: true, data });
    } catch (e: any) {
      app.log.error(e?.response?.data || e.message);
      return reply.code(500).send({ error: e?.response?.data || e.message || 'Server error' });
    }
  });
}
