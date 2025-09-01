// src/routes/webhook.ts
import { FastifyInstance } from 'fastify';
import { WhatsAppConfig } from '../models/WhatsAppConfig';
import { Message } from '../models/Message';

export default async function webhookRoutes(app: FastifyInstance) {
  // GET /api/webhook — vérif Meta
  app.get('/webhook', async (req, reply) => {
    const mode = (req.query as any)['hub.mode'];
    const token = (req.query as any)['hub.verify_token'];
    const challenge = (req.query as any)['hub.challenge'];
    if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      return reply.code(200).send(challenge);
    }
    return reply.code(403).send('Forbidden');
  });

  // POST /api/webhook — événements WhatsApp
  app.post('/webhook', async (req, reply) => {
    try {
      const body = req.body as any;
      if (body.object !== 'whatsapp_business_account') {
        return reply.code(200).send({ ignored: true });
      }

      for (const entry of body.entry ?? []) {
        for (const change of entry.changes ?? []) {
          const value = change.value ?? {};

          // 1) Messages entrants
          if (Array.isArray(value.messages) && value.metadata?.phone_number_id) {
            const phoneNumberId = value.metadata.phone_number_id;

            // On récupère la config (facultatif) mais on NE STOCKE PAS la company.
            // const cfg = await WhatsAppConfig.findOne({ phoneNumberId });

            for (const msg of value.messages) {
              const from = msg.from;
              const waMessageId = msg.id;
              const timestamp = msg.timestamp
                ? new Date(parseInt(msg.timestamp, 10) * 1000)
                : new Date();

              let type: 'text' | 'image' | 'document' | 'audio' | 'video' | 'unknown' = 'unknown';
              let text: string | undefined;

              if (msg.type === 'text') {
                type = 'text';
                text = msg.text?.body;
              } else if (['image', 'document', 'audio', 'video'].includes(msg.type)) {
                type = msg.type as any;
              }

              await Message.create({
                // company: undefined,        // ⬅️ pas de rattachement
                from,
                to: phoneNumberId ? `+${phoneNumberId}` : '',
                direction: 'in',
                type,
                text,
                waMessageId,
                timestamp,
                status: 'received',
                viewed: false,
              });
            }
          }

          // 2) Statuts d’envoi
          if (Array.isArray(value.statuses)) {
            for (const st of value.statuses) {
              const waMessageId = st.id;
              const statusMap: any = {
                sent: 'sent',
                delivered: 'delivered',
                read: 'read',
                failed: 'failed',
              };
              const normalized = statusMap[st.status] || st.status;

              await Message.findOneAndUpdate(
                { waMessageId },
                { $set: { status: normalized } },
                { new: true }
              );
            }
          }
        }
      }

      return reply.code(200).send({ success: true });
    } catch (e: any) {
      app.log.error(e?.response?.data || e.message);
      // Toujours 200 pour éviter les retries agressifs de Meta
      return reply.code(200).send({ success: true });
    }
  });
}
