// src/routes/auth.ts
import { FastifyInstance } from 'fastify';
import { Company } from '../models/Company';
import { User } from '../models/Users'; 
import { generateToken } from '../utils/jwt';

export default async function authRoutes(app: FastifyInstance) {
  // POST /api/auth/register
  app.post('/register', async (req, reply) => {
    try {
      const { companyName, name, email, password } = req.body as {
        companyName?: string;
        name?: string;
        email?: string;
        password?: string;
      };

      // Validation basique
      if (!companyName || !name || !email || !password) {
        return reply.code(400).send({ error: 'Tous les champs sont requis' });
      }

      const normEmail = email.trim().toLowerCase();

      // Créer la société (on part du principe qu’une nouvelle société est créée à chaque inscription)
      const company = await Company.create({ name: companyName.trim() });

      // Création de l’utilisateur (hash géré par le pre-save du modèle)
      const user = await User.create({
        name: name.trim(),
        email: normEmail,
        password,
        company: company._id,
        role: 'admin',
      });

      // Token JWT
      const token = generateToken({ userId: user._id, companyId: company._id });

      return reply.code(201).send({
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          company: { _id: company._id, name: company.name },
        },
      });
    } catch (err: any) {
      // Conflit d'unicité (index unique email+company ou autre clé unique)
      if (err?.code === 11000) {
        return reply.code(409).send({
          error: 'Conflit: donnée déjà existante',
          details: err.keyValue,
        });
      }
      req.log.error(err);
      return reply.code(500).send({ error: "Erreur lors de l'inscription" });
    }
  });

  // POST /api/auth/login
  app.post('/login', async (req, reply) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };

      if (!email || !password) {
        return reply.code(400).send({ error: 'Email et mot de passe requis' });
      }

      const normEmail = email.trim().toLowerCase();

      // Récupérer l'utilisateur + company
      const user = await User.findOne({ email: normEmail }).populate('company');
      if (!user) return reply.code(401).send({ error: 'Utilisateur non trouvé' });

      const ok = await user.comparePassword(password);
      if (!ok) return reply.code(401).send({ error: 'Mot de passe incorrect' });

      const token = generateToken({
        userId: user._id,
        // @ts-ignore - company est peuplé
        companyId: user.company?._id,
      });

      return reply.code(200).send({
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          // @ts-ignore - company est peuplé
          company: user.company ? { _id: user.company._id, name: user.company.name } : undefined,
        },
      });
    } catch (err) {
      req.log.error(err);
      return reply.code(500).send({ error: 'Erreur lors de la connexion' });
    }
  });
}
