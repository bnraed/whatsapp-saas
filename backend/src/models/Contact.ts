import { Schema, model, Document, Types } from 'mongoose';

export interface IContact extends Document {
  company: Types.ObjectId;          // locataire
  name?: string;
  phone: string;                    // E.164 (+216...)
  country?: string;                 // code pays détecté (TN, FR...)
  tags: string[];                   // segmentation
  optOut: boolean;                  // désinscription
  meta?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const ContactSchema = new Schema<IContact>(
  {
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    country: { type: String, trim: true },
    tags: { type: [String], default: [] },
    optOut: { type: Boolean, default: false },
    meta: { type: Schema.Types.Mixed }
  },
  { timestamps: true }
);

// Unicité téléphone par entreprise
ContactSchema.index({ company: 1, phone: 1 }, { unique: true });

export const Contact = model<IContact>('Contact', ContactSchema);
