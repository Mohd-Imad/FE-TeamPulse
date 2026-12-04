import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    color: { type: String, default: '#3b82f6' },
    description: { type: String, default: '', trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        ret.createdBy = ret.createdBy ? String(ret.createdBy) : '';
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Company = mongoose.model('Company', companySchema);
