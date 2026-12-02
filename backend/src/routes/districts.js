const express = require('express');
const router = express.Router();
const districts = require('../data/districts.json');

// GET /api/districts
router.get('/', (req, res) => {
  res.json(districts);
});

// Helper to calculate delivery fee from district name or zone
function getDistrictDeliveryFee(districtName) {
  if (!districtName) return 80; // default to Inside Dhaka if not provided
  const query = districtName.toString().toLowerCase().trim();
  
  if (query === 'inside_dhaka' || query === 'dhaka' || query === 'ঢাকা') return 80;
  if (query === 'sub_dhaka' || query === 'সাব-ঢাকা') return 100;
  if (query === 'outside_dhaka' || query === 'ঢাকার বাইরে') return 130;

  const match = districts.find(d => 
    d.name.toLowerCase() === query ||
    d.nameEn.toLowerCase() === query ||
    d.nameBn.trim() === districtName.toString().trim()
  );
  if (!match) return 130;
  return match.deliveryFee;
}

module.exports = { router, getDistrictDeliveryFee };
