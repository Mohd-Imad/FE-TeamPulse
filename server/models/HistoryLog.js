import mongoose from 'mongoose';

const historyLogSchema = new mongoose.Schema(
  {
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    taskTitle: { type: String, required: true },
    categoryId: { type: String, default: '' },
    companyId: { type: String, default: '' },
    projectId: { type: String, default: '' },
    assigneeId: { type: String, default: '' },
    actorId: { type: String, default: '' },
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: '' },
    action: {
      type: String,
      enum: ['created', 'completed', 'reopened', 'status_changed', 'reassigned', 'updated', 'deleted'],
      default: 'updated',
    },
    summary: { type: String, required: true },
    changes: { type: [String], default: [] },
    timestamp: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        ret.taskId = ret.taskId ? String(ret.taskId) : '';
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

historyLogSchema.index({ taskId: 1, timestamp: -1 });
historyLogSchema.index({ timestamp: -1 });

export const HistoryLog = mongoose.model('HistoryLog', historyLogSchema);
