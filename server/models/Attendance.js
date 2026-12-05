import mongoose from 'mongoose';

export const VALID_ATTENDANCE_CODES = ['P', 'WFH', 'HD', 'CL', 'SL', 'OT'];

const attendanceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    code: {
      type: String,
      enum: VALID_ATTENDANCE_CODES,
      required: true,
    },
    otHours: { type: Number, default: 0, min: 0, max: 24 },
    notes: { type: String, default: '', trim: true },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        ret.userId = ret.userId ? String(ret.userId) : '';
        ret.markedBy = ret.markedBy ? String(ret.markedBy) : '';
        ret.otHours = Number(ret.otHours || 0);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

attendanceSchema.index({ userId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: 1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
