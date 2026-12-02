const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDistrictDeliveryFee } = require('./districts');
const { LETTER_SIZES } = require('../utils/sizeRanges');

const ordersFilePath = path.join(__dirname, '../data/orders.json');
const productsFilePath = path.join(__dirname, '../data/products.json');
const VALID_PAYMENT_METHODS = ['cod', 'bkash', 'nagad'];

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function normalizeBdPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const m = digits.match(/^88(01\d{9})$/);
  return m ? m[1] : digits;
}

function readProducts() {
  if (!fs.existsSync(productsFilePath)) return [];
  const parsed = JSON.parse(fs.readFileSync(productsFilePath, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

function readOrders() {
  if (!fs.existsSync(ordersFilePath)) {
    fs.writeFileSync(ordersFilePath, JSON.stringify([], null, 2));
    return [];
  }
  const data = fs.readFileSync(ordersFilePath, 'utf8');
  return JSON.parse(data);
}

function writeOrders(orders) {
  fs.writeFileSync(ordersFilePath, JSON.stringify(orders, null, 2));
}

// POST /api/orders
router.post('/', (req, res) => {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }

    const {
      customerName,
      name,
      customer,
      phone,
      district,
      fullAddress,
      address,
      items,
      paymentMethod,
      trxId,
      senderPhone,
      paymentDetails,
      isGift,
      giftMessage,
      giftDetails,
      recipientName,
      recipientPhone,
      customHeight
    } = req.body;

    // Normalize field inputs across flat and nested schemas
    const finalCustomerName = String(customerName || (customer && customer.name) || name || '').trim();
    const rawPhone = String(phone || (customer && customer.phone) || '').trim();
    const finalDistrict = String(district || (customer && customer.district) || 'Dhaka').trim();
    const finalAddress = String(fullAddress || address || (customer && customer.address) || '').trim();
    const finalPaymentMethod = String(paymentMethod || 'cod').trim().toLowerCase();
    const finalTrxId = String(trxId || (paymentDetails && paymentDetails.trxId) || '').trim().toUpperCase();
    const finalSenderPhone = String(senderPhone || (paymentDetails && paymentDetails.senderNumber) || '').trim();
    const finalHeightNote = String(customHeight || (customer && customer.heightNote) || '').trim();
    const finalIsGift = Boolean(isGift);
    const finalGiftRecipient = String(recipientName || (giftDetails && giftDetails.recipientName) || '').trim();
    const finalGiftMessage = String(giftMessage || (giftDetails && giftDetails.message) || '').trim();

    if (!finalCustomerName || !rawPhone || !finalAddress || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Please provide all required fields (Name, Phone, Address, Items)' });
    }

    if (!VALID_PAYMENT_METHODS.includes(finalPaymentMethod)) {
      return res.status(400).json({ error: `Invalid paymentMethod. Must be one of: ${VALID_PAYMENT_METHODS.join(', ')}` });
    }

    // Phone validation & normalization for Bangladesh (01XXXXXXXXX)
    const cleanPhone = normalizeBdPhone(rawPhone);
    if (cleanPhone.length < 11) {
      return res.status(400).json({ error: 'Please provide a valid 11-digit Bangladeshi mobile number' });
    }

    // Validate items & compute authoritative subtotal from products.json
    const products = readProducts();
    const normalizedItems = [];
    let subtotal = 0;

    for (const rawItem of items) {
      if (!isPlainObject(rawItem)) {
        return res.status(400).json({ error: 'Each order item must be an object' });
      }

      const rawQty = rawItem.quantity === undefined ? 1 : rawItem.quantity;
      if (
        typeof rawQty === 'boolean' ||
        rawQty === null ||
        rawQty === '' ||
        typeof rawQty === 'object' ||
        !Number.isInteger(Number(rawQty)) ||
        Number(rawQty) < 1 ||
        Number(rawQty) > 1000
      ) {
        return res.status(400).json({ error: 'Each order item must have a positive integer quantity' });
      }
      const qty = Number(rawQty);

      const lookupId = rawItem.productId !== undefined && rawItem.productId !== null ? String(rawItem.productId).trim() : '';
      const lookupAltId = rawItem.id !== undefined && rawItem.id !== null ? String(rawItem.id).trim() : '';
      const lookupSku = rawItem.sku !== undefined && rawItem.sku !== null ? String(rawItem.sku).trim().toLowerCase() : '';

      const product = products.find(p =>
        (lookupId && p.id === lookupId) ||
        (lookupAltId && p.id === lookupAltId) ||
        (lookupSku && p.sku && p.sku.toLowerCase() === lookupSku)
      );

      if (!product) {
        return res.status(400).json({ error: 'Order contains an unknown or invalid product' });
      }

      const unitPrice = Number(product.price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        return res.status(400).json({ error: 'Product has invalid catalog price' });
      }

      if (rawItem.price !== undefined && rawItem.price !== null && rawItem.price !== '') {
        if (typeof rawItem.price === 'boolean' || typeof rawItem.price === 'object') {
          return res.status(400).json({ error: 'Invalid item price format' });
        }
        const suppliedPrice = Number(rawItem.price);
        if (!Number.isFinite(suppliedPrice) || suppliedPrice < 0 || suppliedPrice !== unitPrice) {
          return res.status(400).json({ error: 'Item price does not match catalog price' });
        }
      }

      const rawSizeInput = rawItem.selectedSize !== undefined ? rawItem.selectedSize : rawItem.size;
      if (rawSizeInput !== undefined && rawSizeInput !== null && (typeof rawSizeInput === 'boolean' || typeof rawSizeInput === 'object')) {
        return res.status(400).json({ error: 'Invalid size format' });
      }
      const rawSelectedSize = rawSizeInput !== undefined && rawSizeInput !== null ? String(rawSizeInput).trim() : '';
      const selectedSize = LETTER_SIZES.includes(rawSelectedSize.toUpperCase())
        ? rawSelectedSize.toUpperCase()
        : rawSelectedSize;

      if (selectedSize && Array.isArray(product.sizes) && product.sizes.length > 0) {
        const allowedSizes = product.sizes.map(s => (typeof s === 'object' && s !== null ? String(s.size) : String(s)));
        if (!allowedSizes.includes(selectedSize)) {
          return res.status(400).json({
            error: `Size "${selectedSize}" is outside the available range for ${product.title}`
          });
        }
        if (product.sizeStock && product.sizeStock[selectedSize] === false) {
          return res.status(400).json({
            error: `Size "${selectedSize}" is currently out of stock for ${product.title}`
          });
        }
      }

      subtotal += unitPrice * qty;

      normalizedItems.push({
        productId: product.id,
        id: product.id,
        sku: product.sku,
        title: product.title,
        titleEn: product.title,
        titleBn: product.titleBn || product.title,
        size: selectedSize,
        selectedSize,
        quantity: qty,
        price: unitPrice,
        image: product.image || rawItem.image || ''
      });
    }

    // Calculate 3-tier delivery fee
    const deliveryFee = getDistrictDeliveryFee(finalDistrict);
    const totalAmount = subtotal + deliveryFee;

    // Verify bKash / Nagad requirements if selected
    if ((finalPaymentMethod === 'bkash' || finalPaymentMethod === 'nagad') && !finalTrxId) {
      return res.status(400).json({ error: 'Transaction ID (TrxID) is required for bKash/Nagad payments' });
    }

    const orders = readOrders();
    let orderId;
    do {
      orderId = `BF-ORD-${crypto.randomInt(100000, 1000000)}`;
    } while (orders.some(o => o.id === orderId));

    const newOrder = {
      id: orderId,
      createdAt: new Date().toISOString(),
      customerName: finalCustomerName,
      phone: cleanPhone,
      district: finalDistrict,
      fullAddress: finalAddress,
      customer: {
        name: finalCustomerName,
        phone: cleanPhone,
        district: finalDistrict,
        address: finalAddress,
        heightNote: finalHeightNote
      },
      items: normalizedItems,
      subtotal,
      deliveryFee,
      shippingFee: deliveryFee,
      total: totalAmount,
      totalAmount,
      paymentMethod: finalPaymentMethod,
      paymentDetails: (finalPaymentMethod === 'bkash' || finalPaymentMethod === 'nagad') ? {
        senderNumber: finalSenderPhone,
        trxId: finalTrxId
      } : null,
      trxId: finalTrxId,
      senderPhone: finalSenderPhone,
      status: 'Pending',
      isGift: finalIsGift,
      giftDetails: finalIsGift ? {
        recipientName: finalGiftRecipient,
        message: finalGiftMessage
      } : null,
      giftMessage: finalGiftMessage,
      recipientName: finalGiftRecipient,
      recipientPhone: recipientPhone || '',
      customHeight: finalHeightNote
    };

    orders.unshift(newOrder);
    writeOrders(orders);

    res.status(201).json({
      success: true,
      orderId,
      message: 'Order placed successfully! We will contact you shortly to confirm your delivery.',
      messageBn: 'আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে! ডেলিভারি নিশ্চিত করতে শীঘ্রই আমরা আপনার সাথে যোগাযোগ করব।',
      order: newOrder
    });
  } catch (err) {
    console.error('Order creation error:', err);
    res.status(500).json({ error: 'Failed to process order' });
  }
});

// GET /api/orders/track/:query (Anti-IDOR Exact Match & PII Protection)
router.get('/track/:query', (req, res) => {
  try {
    const rawQuery = String(req.params.query || '').trim();
    if (rawQuery.length < 8) {
      return res.status(400).json({ error: 'Query too short. Please provide a full Order ID or 11-digit mobile number.' });
    }

    const q = rawQuery.toLowerCase();
    const cleanPhone = normalizeBdPhone(rawQuery);

    const orders = readOrders();
    const matching = orders.filter(o => {
      if (o.id && o.id.toLowerCase() === q) return true;
      if (
        cleanPhone.length >= 11 &&
        (normalizeBdPhone(o.phone) === cleanPhone || normalizeBdPhone(o.customer?.phone) === cleanPhone)
      ) {
        return true;
      }
      return false;
    });

    if (!matching.length) {
      return res.status(404).json({ error: 'No order found with the provided Order ID or Phone number' });
    }

    // Sanitize order output: NEVER leak customer's full address, notes, or payment TrxID in public tracker!
    const sanitizedOrders = matching.map(o => ({
      id: o.id,
      status: o.status || 'Pending',
      createdAt: o.createdAt,
      district: o.district || o.customer?.district || 'Dhaka',
      deliveryFee: o.deliveryFee,
      totalAmount: o.totalAmount || o.total,
      total: o.totalAmount || o.total,
      paymentMethod: o.paymentMethod || 'cod',
      itemsCount: (o.items || []).length,
      items: (o.items || []).map(item => ({
        id: item.id || item.productId,
        titleEn: item.titleEn || item.title || 'Apparel Item',
        titleBn: item.titleBn || 'পোশাক',
        price: item.price,
        quantity: item.quantity,
        selectedSize: item.selectedSize || item.size || ''
      }))
    }));

    res.json({
      order: sanitizedOrders[0],
      orders: sanitizedOrders
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to track order' });
  }
});

module.exports = router;
