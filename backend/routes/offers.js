// Offer letters: admin aur HR dono yahi use karte hain
const wrap = require('../utils/wrap');

module.exports = require('../utils/crud')('offer_letters', {
  beforeSave: async d => {
    if ('candidate' in d && !String(d.candidate || '').trim()) throw wrap.err(400, 'Please enter the candidate name');
    if ('designation' in d && !String(d.designation || '').trim()) throw wrap.err(400, 'Please enter the designation');
  },
});
