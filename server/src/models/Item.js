const mongoose = require('mongoose');
const { CATEGORIES, AREAS, COLOURS, ITEM_STATUSES } = require('../config/constants');

const { ObjectId } = mongoose.Schema.Types;

// One entry in the item's audit trail: who did what, when.
const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true }, // e.g. "logged", "claim_approved", "returned"
    by: { type: ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
    note: { type: String, maxlength: 300 },
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema(
  {
    // ----- Public: students can see these -----
    category: { type: String, enum: CATEGORIES, required: true },
    title: { type: String, trim: true, maxlength: 60, default: '' }, // optional, e.g. "Earphones with case"
    area: { type: String, enum: AREAS, required: true },
    colour: { type: String, enum: COLOURS, default: 'other' },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    photoPath: { type: String, default: null }, // e.g. "/uploads/ab12....jpg"
    photoPublic: { type: Boolean, default: true },

    // ----- Staff only -----
    foundAt: { type: Date, required: true }, // exact date/time (students see only the week)
    // Details only the real owner would know. `select: false` means queries
    // leave this out unless they ask for it with .select('+hidden').
    hidden: {
      type: new mongoose.Schema(
        {
          exactSpot: { type: String, trim: true, maxlength: 120, default: '' },
          brand: { type: String, trim: true, maxlength: 60, default: '' },
          marks: { type: String, trim: true, maxlength: 300, default: '' },
        },
        { _id: false }
      ),
      default: () => ({}),
      select: false,
    },
    collectedBy: { type: ObjectId, ref: 'User', required: true },

    // ----- Workflow -----
    status: { type: String, enum: ITEM_STATUSES, default: 'available', index: true },
    approvedClaim: { type: ObjectId, ref: 'Claim', default: null },
    returnedTo: {
      student: { type: ObjectId, ref: 'User' },
      name: String,
      rollNumber: String,
      idChecked: Boolean,
      at: Date,
      by: { type: ObjectId, ref: 'User' },
    },
    disposal: {
      at: Date,
      by: { type: ObjectId, ref: 'User' },
      note: String,
    },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true }
);

itemSchema.index({ status: 1, foundAt: -1 });

itemSchema.methods.addHistory = function addHistory(action, by, note) {
  this.history.push({ action, by, note });
};

itemSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Item', itemSchema);
