import axios from 'axios';
import { WhatsAppConfig } from '../models/WhatsAppConfig';

// Envoie un message WhatsApp via l’API Cloud
export async function sendWhatsAppMessage(companyId: string, to: string, message: string) {
  // Récupérer la config pour ce locataire
  const config = await WhatsAppConfig.findOne({ company: companyId });
  if (!config) {
    throw new Error('Configuration WhatsApp non trouvée pour cette entreprise.');
  }

  const url = `https://graph.facebook.com/v19.0/${config.phoneNumberId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body: message }
  };

  const headers = {
    Authorization: `Bearer ${config.accessToken}`,
    'Content-Type': 'application/json'
  };

  const response = await axios.post(url, payload, { headers });

  return response.data;
}
