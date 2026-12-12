const mongoose = require('mongoose');
const { CLAIM_STATUSES } = require('../config/constants');

const { ObjectId } = mongoose.Schema.Types;

const claimSchema = new mongoose.Schema(
  {
    item: { type: ObjectId, ref: 'Item', required: true, index: true },
    student: { type: ObjectId, ref: 'User', required: true, index: true },

    // The student's answers. They only ask for what the public board does NOT show.
    lostPlace: { type: String, required: true, trim: true, maxlength: 150 },
    lostAt: { type: Date, required: true },
    brandColour: { type: String, required: true, trim: true, maxlength: 100 },
    marks: { type: String, required: true, trim: true, maxlength: 400 },
    photoPath: { type: String, default: null }, // optional proof photo

    status: { type: String, enum: CLAIM_STATUSES, default: 'pending', index: true },
    rejectReason: { type: String, trim: true, maxlength: 300 },
    reviewedBy: { type: ObjectId, ref: 'User' },
    reviewedAt: Date,
    // What the desk ticked when comparing (kept for the record).
    checks: {
      photo: Boolean,
      place: Boolean,
      time: Boolean,
      brandColour: Boolean,
      marks: Boolean,
    },
  },
  { timestamps: true }
);

// One claim per student per item, ever: someone who was rejected cannot
// keep guessing on the same item.
claimSchema.index({ item: 1, student: 1 }, { unique: true });

claimSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Claim', claimSchema);
