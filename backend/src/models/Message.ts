import mongoose, { Schema, Types } from 'mongoose';

export type MessageStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'received';
export type MessageDirection = 'in' | 'out';
export type MessageType = 'text' | 'image' | 'document' | 'audio' | 'video' | 'unknown';

export interface IMessage {
  company: Types.ObjectId;
  from?: string;          // E.164
  to?: string;            // E.164
  direction: MessageDirection;
  type: MessageType;
  text?: string;
  waMessageId?: string;   // id renvoyé par Graph
  status: MessageStatus;
  timestamp: Date;
  error?: string;
  viewed: boolean;        // 👈 non-lu côté agent
}

const MessageSchema = new Schema<IMessage>(
  {
    company: { type: Schema.Types.ObjectId, ref: 'Company', index: true, required: true },
    from: { type: String },
    to: { type: String },
    direction: { type: String, enum: ['in', 'out'], required: true },
    type: { type: String, enum: ['text', 'image', 'document', 'audio', 'video', 'unknown'], default: 'text' },
    text: { type: String },
    waMessageId: { type: String, index: true },
    status: {
      type: String,
      enum: ['queued', 'sent', 'delivered', 'read', 'failed', 'received'],
      default: 'queued',
      index: true,
    },
    timestamp: { type: Date, default: () => new Date(), index: true },
    error: { type: String },
    viewed: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Index pour accélérer les fils par peer
MessageSchema.index({ company: 1, from: 1, timestamp: -1 });
MessageSchema.index({ company: 1, to: 1, timestamp: -1 });

export const Message =
  mongoose.models.Message || mongoose.model<IMessage>('Message', MessageSchema);
