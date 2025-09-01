# WhatsApp SaaS – Plateforme Multi-Tenants

Plateforme de gestion centralisée des conversations WhatsApp Cloud API avec support multi-entreprise, gestion des contacts, dashboard de monitoring et envoi de messages.

## 🚀 Fonctionnalités principales

- 🔐 Authentification multi-locataire (entreprise + utilisateur)
- 📥 Inbox unifiée : affichage des messages reçus / envoyés
- 📤 Envoi de messages simples & templates WhatsApp
- 📊 Dashboard dynamique avec graphiques (messages, campagnes, etc.)
- 👥 Gestion des contacts (import CSV/XLSX, tags, opt-out)
- ⚙️ Paramétrage WhatsApp Business Cloud (token, numéro, business ID)
- 🌐 Webhook WhatsApp Cloud API (réception messages + status)
- 🧠 UI moderne avec Next.js 14 + Tailwind CSS
- 📦 Backend Node.js (Fastify + Mongoose)

## 🧱 Stack technique

| Couche        | Techno                         |
| ------------- | ------------------------------ |
| Frontend      | Next.js 14 (App Router)        |
| Backend API   | Fastify                        |
| Base de données | MongoDB + Mongoose           |
| Auth          | JWT                            |
| UI            | TailwindCSS + ApexCharts       |
| API Tierce    | WhatsApp Cloud API Meta        |

---

## 📂 Structure du projet

```bash
frontend/
  └── src/
      └── app/
          ├── login/          # Page de connexion
          ├── register/       # Page d'inscription
          └── dashboard/
              ├── inbox/      # Messagerie
              ├── contacts/   # Contacts
              ├── settings/   # Paramètres API
              └── messages/   # Historique

backend/
  ├── src/
      ├── routes/
          ├── auth.ts
          ├── message.ts
          └── webhook.ts
      ├── models/
          ├── User.ts
          ├── Company.ts
          ├── Message.ts
          ├── Contact.ts
          └── WhatsAppConfig.ts
✅ Pour démarrer
1. Cloner et installer
git clone https://github.com/ton-compte/whatsapp-saas.git
cd whatsapp-saas

# Backend
cd backend
npm install
cp .env.example .env  # configure ton MongoDB URI et JWT_SECRET

# Frontend
cd ../frontend
npm install
cp .env.local.example .env.local

2. Lancer le projet
# Backend (dans /backend)
npm run dev

# Frontend (dans /frontend)
npm run dev

3. Tester Webhook WhatsApp

Active ton webhook depuis Meta Developer

Vérifie qu’il pointe vers https://xxx.eu.dev.tunnels.ms/api/webhook

Token de vérification à configurer dans .env (WHATSAPP_VERIFY_TOKEN)