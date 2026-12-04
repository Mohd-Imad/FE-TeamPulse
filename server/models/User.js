import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['admin', 'manager', 'team_leader', 'video_editor'],
      default: 'video_editor',
    },
    title: { type: String, default: 'Video Editor', trim: true },
    teamName: { type: String, default: '', trim: true },
    avatarColor: { type: String, default: '#6366f1' },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    companyIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Company' }],
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        ret.managerId = ret.managerId ? String(ret.managerId) : '';
        ret.companyIds = Array.isArray(ret.companyIds) ? ret.companyIds.map((id) => String(id)) : [];
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
