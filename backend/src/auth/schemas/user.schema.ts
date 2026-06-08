import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  password: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ default: 'user', enum: ['admin', 'user'] })
  role: string;

  @Prop({
    type: {
      provider: { type: String, enum: ['gemini', 'openai', 'claude'], default: 'gemini' },
      apiKey: { type: String, default: '' },
      model: { type: String, default: 'gemini-2.0-flash' },
    },
    default: { provider: 'gemini', apiKey: '', model: 'gemini-2.0-flash' },
  })
  aiSettings: {
    provider: string;
    apiKey: string;
    model: string;
  };
}

export const UserSchema = SchemaFactory.createForClass(User);
