import React, { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext();

export const translations = {
  en: {
    // Top Bar
    hotline: "Hotline",
    codAvailable: "Cash on Delivery Nationwide",
    exchangePolicy: "7-Day Free Doorstep Size Exchange",
    trackOrder: "Track Order",

    // Navbar
    brandTagline: "TAILORED PLUS-SIZE",
    searchPlaceholder: "Search by shirt, katua, pant, or chest size (e.g. 54\")",
    sizeChart: "Size Chart",
    profile: "Profile",
    cart: "Cart",
    menu: "Menu",
    freeTailoring: "Free Tailoring",
    inches: "Inches",
    sizeRangeBadge: "3XL to 14XL",

    // Drawer Categories
    categories: "Categories",
    newArrivals: "New Arrivals",
    specialOffers: "Special Offers",
    allProducts: "All Products",
    mensCollection: "Men's Plus-Size",
    womensCollection: "Women's Plus-Size",
    summerCollection: "Summer Collection",
    winterCollection: "Winter Collection",
    katuaPanjabi: "Katua & Panjabi",
    tshirtsPolos: "T-Shirts & Polos",
    casualShirts: "Casual & Formal Shirts",
    pantsJeans: "Jeans, Cargo & Chinos",
    pajamas: "Pajamas & Loungewear",
    customFit: "Custom Fit & Alteration",
    sizeGuide: "Visual Size Guide",
    customerCare: "Need help choosing size? Call us:",

    // Hero
    heroTag: "EXCLUSIVELY CRAFTED FOR 46\" TO 70\" CHEST",
    heroTitle: "Confidence in Every Fit. Modern Style for Big Builds.",
    heroSubtitle: "Say goodbye to boxy, suffocating clothes. Discover 100% breathable combed cotton shirts, katuas, polos, and flexible pants engineered for Bangladesh's climate.",
    shopByChest: "Shop by Chest Size",
    exploreCollection: "Explore All Styles",

    // Chest Size Selector
    selectChestSize: "Select Your Chest Measurement",
    chestSubtitle: "Skip the guesswork—click your exact chest inches to see styles in stock for your frame.",
    allSizes: "All Sizes",

    // Product Card
    sku: "SKU",
    inStock: "In Stock",
    outOfStock: "Sold Out",
    quickOrder: "Quick Order",
    viewDetails: "View Details",
    save: "Save",

    // Product Modal
    selectSize: "Select Your Size",
    sizeNote: "All sizes in inches. Engineered with extra belly room so buttons never gap.",
    fabricSpecsTitle: "Fabric & Craftsmanship Details",
    gsm: "Fabric Weight",
    material: "Material",
    shrinkage: "Shrinkage",
    deliveryBoxTitle: "Delivery & Return Guarantee",
    deliveryInsideDhaka: "Inside Dhaka: ৳80 (2-3 Days)",
    deliverySubDhaka: "Sub-Dhaka (Gazipur/Savar/Narayanganj): ৳100 (2-4 Days)",
    deliveryOutsideDhaka: "Outside Dhaka: ৳130 (3-5 Days)",
    freeExchangeGuaranteed: "7-Day Free Doorstep Exchange if size doesn't fit",
    addToCart: "Add to Bag",
    buyNow: "Buy Now (Express Checkout)",

    // Cart Drawer
    yourCart: "Your Shopping Bag",
    emptyCart: "Your bag is empty",
    startShopping: "Discover Plus-Size Styles",
    subtotal: "Subtotal",
    deliveryFee: "Delivery Fee",
    total: "Total",
    proceedToCheckout: "Proceed to Checkout",

    // Checkout Modal
    expressCheckout: "Express 1-Page Checkout",
    checkoutSubtitle: "Complete your order in 30 seconds without creating an account.",
    customerName: "Full Name",
    namePlaceholder: "e.g. Mohammad Tanvir",
    phoneNumber: "Mobile Number",
    phonePlaceholder: "01XXXXXXXXX",
    deliveryArea: "Delivery District / Zone",
    selectDistrict: "Select your district",
    fullAddress: "Full Delivery Address",
    addressPlaceholder: "House, Road, Area, Thana / Courier Pickup details",
    customHeightLabel: "Your Height (Optional, for 60\"-70\" length tailoring)",
    customHeightPlaceholder: "e.g. 5'10\" or 6'1\"",
    isGiftLabel: "This order is a gift (Ship without price tag)",
    giftRecipientName: "Recipient Name",
    giftRecipientPhone: "Recipient Phone",
    giftMessage: "Personal Gift Message",
    paymentMethod: "Payment Method",
    cod: "Cash on Delivery (Pay when you receive)",
    bkashNagad: "bKash / Nagad Mobile Banking",
    paymentInstructions: "Please send payment to our official account:",
    trxIdLabel: "Transaction ID (TrxID)",
    senderPhoneLabel: "Sender bKash / Nagad Number",
    confirmOrder: "Confirm Order Now",
    processing: "Processing Order...",

    // Order Success
    orderSuccessTitle: "Order Confirmed Successfully!",
    orderNumber: "Your Order ID",
    orderSuccessMsg: "Thank you for shopping with BoldFrame! Our team will call you shortly to confirm your parcel dispatch.",
    continueShopping: "Back to Home",

    // Custom Fit Banner
    customFitTitle: "Worried About Shirt or Sleeve Length?",
    customFitDesc: "For 60\" to 70\" chests, height proportions vary significantly. Mention your height at checkout and our master tailors will customize your length before shipping at no extra charge.",
    requestCustomFit: "Consult Tailor on WhatsApp",

    // Trust Badges
    badge1Title: "Proportionate Cutting",
    badge1Desc: "Custom patterns built from scratch for 46\"–70\" builds, never merely enlarged regular clothes.",
    badge2Title: "100% Breathable Fabrics",
    badge2Desc: "Pre-shrunk combed cotton & soft linens designed to stay cool in Bangladesh humidity.",
    badge3Title: "7-Day Free Exchange",
    badge3Desc: "Size too snug or loose? Swap sizes right at your doorstep with zero return hassle.",
    badge4Title: "Cash on Delivery",
    badge4Desc: "Inspect your package upon delivery before paying cash anywhere in Bangladesh.",

    // Footer
    brandBio: "BoldFrame is Bangladesh's pioneering dedicated plus-size menswear & womenswear brand. Providing unapologetic modern style, superior fabric breathability, and true fit from 3XL to 14XL.",
    addressTitle: "Our Office & Display Hub",
    adaborAddress: "Adabor, Ring Road, Dhaka-1207, Bangladesh",
    customerSupport: "Customer Support",
    allRightsReserved: "All Rights Reserved. Engineered with True Fit for Every Frame.",

    // Customer Auth & Profile
    createProfile: "Create Profile",
    signIn: "Sign In",
    signUp: "Sign Up",
    signOut: "Sign Out",
    myProfile: "My Profile",
    welcome: "Welcome",
    continueWithGoogle: "Continue with Google",
    continueWithFacebook: "Continue with Facebook",
    orWithEmail: "Or continue with Email / Phone",
    fullName: "Full Name",
    emailOrPhone: "Email or Phone Number",
    password: "Password",
    confirmPassword: "Confirm Password",
    signInTitle: "Customer Sign In",
    signUpTitle: "Create Customer Profile",
    signInSubtitle: "Sign in to manage your orders and fast checkout",
    signUpSubtitle: "Join BoldFrame for personalized sizing and order history",
    noAccount: "Don't have an account? Sign Up",
    hasAccount: "Already have an account? Sign In",
    profileDetails: "Profile Details",
    ordersHistory: "My Orders",
    noOrders: "No orders found for this account.",
    savedAddress: "Saved Delivery Address",
    saveAddress: "Save Address",
    updateAddress: "Update Address",
    phoneRequired: "Please enter your mobile number or email",
    nameRequired: "Please enter your name",
    passwordsDoNotMatch: "Passwords do not match",
    orderDate: "Date",
    orderTotal: "Total",
    orderStatus: "Status"
  },

  bn: {
    // Top Bar
    hotline: "হটলাইন",
    codAvailable: "সারাদেশে ক্যাশ অন ডেলিভারি সুবিধা",
    exchangePolicy: "৭ দিনের ফ্রি ডোরস্টেপ সাইজ এক্সচেঞ্জ গ্যারান্টি",
    trackOrder: "অর্ডার ট্র্যাক",

    // Navbar
    brandTagline: "টেইলর্ড প্লাস-সাইজ",
    searchPlaceholder: "শার্ট, কাটুয়া, প্যান্ট বা চেস্ট সাইজ লিখে খুঁজুন (যেমন: 54\")",
    sizeChart: "সাইজ চার্ট",
    profile: "প্রোফাইল",
    cart: "ব্যাগ",
    menu: "মেনু",
    freeTailoring: "ফ্রি টেইলরিং",
    inches: "ইঞ্চি",
    sizeRangeBadge: "৩XL থেকে ১৪XL",

    // Drawer Categories
    categories: "প্রোডাক্ট ক্যাটাগরি",
    newArrivals: "নতুন কালেকশন",
    specialOffers: "বিশেষ অফার ও ছাড়",
    allProducts: "সকল পোশাক",
    mensCollection: "মেনস প্লাস-সাইজ",
    womensCollection: "ওমেনস প্লাস-সাইজ",
    summerCollection: "সামার কালেকশন",
    winterCollection: "উইন্টার কালেকশন",
    katuaPanjabi: "কাটুয়া ও পাঞ্জাবি",
    tshirtsPolos: "টি-শার্ট ও পোলো",
    casualShirts: "ক্যাজুয়াল ও ফরমাল শার্ট",
    pantsJeans: "জিন্স, কার্গো ও চিনোস",
    pajamas: "পায়জামা ও ট্রাউজার",
    customFit: "কাস্টম ফিট ও অল্টারেশন",
    sizeGuide: "ভিজ্যুয়াল সাইজ চার্ট",
    customerCare: "সাইজ বুঝতে সাহায্য প্রয়োজন? সরাসরি কল করুন:",

    // Hero
    heroTag: "শুধুমাত্র ৪৬\" থেকে ৭০\" চেস্টের জন্য বিশেষ কাটিং",
    heroTitle: "বড় মাপেও আধুনিক স্টাইল ও শতভাগ স্বস্তি",
    heroSubtitle: "ঢিলেঢালা বা একঘেয়ে পোশাকের দিন শেষ। বাংলাদেশের গরম ও আর্দ্র আবহাওয়ার জন্য ১০০% ব্রিদেবল কম্বড কটন শার্ট, কাটুয়া, পোলো ও ফ্লেক্স প্যান্ট এখন আপনার নিখুঁত মাপেই।",
    shopByChest: "বুকের মাপ অনুযায়ী কিনুন",
    exploreCollection: "সব কালেকশন দেখুন",

    // Chest Size Selector
    selectChestSize: "আপনার বুকের ইঞ্চি মাপ বেছে নিন",
    chestSubtitle: "বিভ্রান্তিকর সাইজ কোড নয়—সরাসরি আপনার ইঞ্চি মাপে ক্লিক করে স্টকে থাকা পোশাকগুলো দেখুন।",
    allSizes: "সব সাইজ",

    // Product Card
    sku: "কোড",
    inStock: "স্টকে আছে",
    outOfStock: "স্টক শেষ",
    quickOrder: "অর্ডার করুন",
    viewDetails: "বিস্তারিত দেখুন",
    save: "ছাড়",

    // Product Modal
    selectSize: "আপনার সাইজ সিলেক্ট করুন",
    sizeNote: "সব মাপ ইঞ্চিতে। পেটের অংশে বাড়তি কমফোর্ট কার্ভ রাখা হয়েছে যাতে বোতাম ফাঁক না হয়।",
    fabricSpecsTitle: "ফ্যাব্রিক ও কাপড়ের কারিগরি বিবরণ",
    gsm: "ফেব্রিক ওজন",
    material: "উপাদান",
    shrinkage: "শ্রিংকেজ গ্যারান্টি",
    deliveryBoxTitle: "ডেলিভারি চার্জ ও রিটার্ন নিয়ম",
    deliveryInsideDhaka: "ঢাকার মধ্যে: ৳৮০ (২–৩ কর্মদিবস)",
    deliverySubDhaka: "সাব-ঢাকা (গাজীপুর/সাভার/নারায়ণগঞ্জ): ৳১০০ (২–৪ দিন)",
    deliveryOutsideDhaka: "ঢাকার বাইরে: ৳১৩০ (৩–৫ দিন)",
    freeExchangeGuaranteed: "সাইজ ছোট বা বড় হলে ৭ দিনের মধ্যে কুরিয়ার ম্যানের মাধ্যমে ফ্রি এক্সচেঞ্জ",
    addToCart: "ব্যাগে যোগ করুন",
    buyNow: "সরাসরি অর্ডার করুন (এক্সপ্রেস)",

    // Cart Drawer
    yourCart: "আপনার শপিং ব্যাগ",
    emptyCart: "আপনার ব্যাগটি খালি রয়েছে",
    startShopping: "প্লাস-সাইজ পোশাক দেখুন",
    subtotal: "উপমোট বিল",
    deliveryFee: "ডেলিভারি চার্জ",
    total: "সর্বমোট বিল",
    proceedToCheckout: "অর্ডার কনফার্ম করুন",

    // Checkout Modal
    expressCheckout: "১-পেজ এক্সপ্রেস চেকআউট",
    checkoutSubtitle: "অ্যাকাউন্ট খোলার কোনো ঝামেলা ছাড়াই মাত্র ৩০ সেকেন্ডে অর্ডার সম্পূর্ণ করুন।",
    customerName: "আপনার পূর্ণ নাম",
    namePlaceholder: "যেমন: মোহাম্মদ তানভীর",
    phoneNumber: "মোবাইল নম্বর",
    phonePlaceholder: "০১৭XXXXXXXX",
    deliveryArea: "ডেলিভারি জেলা / জোন",
    selectDistrict: "আপনার জেলা নির্বাচন করুন",
    fullAddress: "সম্পূর্ণ ডেলিভারি ঠিকানা",
    addressPlaceholder: "বাড়ি নম্বর, রোড নম্বর, এলাকা, থানা / কুরিয়ার পয়েন্ট",
    customHeightLabel: "আপনার উচ্চতা (ঐচ্ছিক, ৬০\"–৭০\" চেস্টের লম্বা অল্টারেশনের জন্য)",
    customHeightPlaceholder: "যেমন: ৫'১০\" বা ৬'১\"",
    isGiftLabel: "এটি একটি উপহার (পার্সেলের সাথে প্রাইস ট্যাগ যাবে না)",
    giftRecipientName: "প্রাপকের নাম",
    giftRecipientPhone: "প্রাপকের মোবাইল নম্বর",
    giftMessage: "উপহারের শুভেচ্ছা বার্তা",
    paymentMethod: "মূল্য পরিশোধ পদ্ধতি",
    cod: "ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা দিন)",
    bkashNagad: "বিকাশ / নগদ মোবাইল ব্যাংকিং",
    paymentInstructions: "অনুগ্রহ করে আমাদের অফিশিয়াল একাউন্টে টাকা পাঠান:",
    trxIdLabel: "ট্রানজেকশন আইডি (TrxID)",
    senderPhoneLabel: "প্রেরকের বিকাশ / নগদ নম্বর",
    confirmOrder: "অর্ডার নিশ্চিত করুন",
    processing: "অর্ডার প্রসেস হচ্ছে...",

    // Order Success
    orderSuccessTitle: "আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!",
    orderNumber: "অর্ডার নম্বর",
    orderSuccessMsg: "বোল্ড ফ্রেম থেকে কেনাকাটা করার জন্য ধন্যবাদ! পার্সেল পাঠানোর পূর্বে ডেলিভারি নিশ্চিত করতে আমাদের প্রতিনিধি শীঘ্রই ফোন করবেন।",
    continueShopping: "হোমে ফিরে যান",

    // Custom Fit Banner
    customFitTitle: "শার্টের লম্বা বা হাতা নিয়ে চিন্তিত?",
    customFitDesc: "৬০\" থেকে ৭০\" চেস্টের ক্ষেত্রে উচ্চতাভেদে শার্টের লম্বায় তারতম্য হয়। চেকআউটে আপনার উচ্চতা জানিয়ে দিন—আমাদের কারিগররা পাঠানোর আগেই কোনো অতিরিক্ত ফি ছাড়াই আপনার মাপমতো অল্টার করে দেবে।",
    requestCustomFit: "হোয়াটসঅ্যাপে টেইলর পরামর্শ নিন",

    // Trust Badges
    badge1Title: "নিখুঁত প্লাস-সাইজ প্যাটার্ন",
    badge1Desc: "সাধারণ পোশাক বড় করে নয়, বরং ৪৬\" থেকে ৭০\" শরীরের গঠন বুঝে বিশেষভাবে তৈরি।",
    badge2Title: "১০০% ব্রিদেবল ফ্যাব্রিক",
    badge2Desc: "প্রি-শ্রিঙ্ক কম্বড কটন ও লিনেন কাপড়, যা ধোয়ার পরেও ছোট হয় না এবং শরীর ঠান্ডা রাখে।",
    badge3Title: "৭ দিনের ফ্রি এক্সচেঞ্জ",
    badge3Desc: "মাপ নিয়ে কোনো চিন্তা নেই; সাইজ না মিললে আপনার দরজায় এসে ফ্রিতে বদলে দেওয়া হবে।",
    badge4Title: "ক্যাশ অন ডেলিভারি",
    badge4Desc: "সারাদেশে কুরিয়ার পার্সেল হাতে পেয়ে চেক করে মূল্য পরিশোধ করার ১০০% নিশ্চয়তা।",

    // Footer
    brandBio: "বোল্ড ফ্রেম বাংলাদেশের অগ্রগামী প্লাস-সাইজ পোশাক ব্র্যান্ড। ৩XL থেকে ১৪XL পর্যন্ত আধুনিক ডিজাইন, সর্বোচ্চ ফেব্রিক কোয়ালিটি ও সঠিক ফিটিংয়ের নির্ভরযোগ্য প্রতিষ্ঠান।",
    addressTitle: "আমাদের অফিস ও ডিসপ্লে হাব",
    adaborAddress: "আদাবর, রিং রোড, ঢাকা-১২০৭, বাংলাদেশ",
    customerSupport: "কাস্টমার কেয়ার",
    allRightsReserved: "সর্বস্বত্ব সংরক্ষিত। বোল্ড ফ্রেম — আরামেই আত্মবিশ্বাস।",

    // Customer Auth & Profile
    createProfile: "প্রোফাইল তৈরি",
    signIn: "সাইন ইন",
    signUp: "সাইন আপ",
    signOut: "সাইন আউট",
    myProfile: "আমার প্রোফাইল",
    welcome: "স্বাগতম",
    continueWithGoogle: "Google দিয়ে এগিয়ে যান",
    continueWithFacebook: "Facebook দিয়ে এগিয়ে যান",
    orWithEmail: "অথবা ইমেইল / ফোন নম্বর দিয়ে",
    fullName: "আপনার পূর্ণ নাম",
    emailOrPhone: "ইমেইল বা মোবাইল নম্বর",
    password: "পাসওয়ার্ড",
    confirmPassword: "পাসওয়ার্ড নিশ্চিত করুন",
    signInTitle: "কাস্টমার সাইন ইন",
    signUpTitle: "নতুন প্রোফাইল তৈরি করুন",
    signInSubtitle: "সহজ চেকআউট এবং অর্ডার দেখতে সাইন ইন করুন",
    signUpSubtitle: "বোল্ড ফ্রেমে আপনার মাপ ও অর্ডারের তথ্য সেভ রাখুন",
    noAccount: "অ্যাকাউন্ট নেই? সাইন আপ করুন",
    hasAccount: "ইতিমধ্যে অ্যাকাউন্ট আছে? সাইন ইন করুন",
    profileDetails: "প্রোফাইলের বিবরণ",
    ordersHistory: "আমার অর্ডারসমূহ",
    noOrders: "এখনো কোনো অর্ডার পাওয়া যায়নি।",
    savedAddress: "সংরক্ষিত ডেলিভারি ঠিকানা",
    saveAddress: "ঠিকানা সংরক্ষণ করুন",
    updateAddress: "ঠিকানা আপডেট করুন",
    phoneRequired: "মোবাইল নম্বর অথবা ইমেইল দিন",
    nameRequired: "আপনার নাম লিখুন",
    passwordsDoNotMatch: "পাসওয়ার্ড মিলছে না",
    orderDate: "তারিখ",
    orderTotal: "মোট",
    orderStatus: "স্ট্যাটাস"
  }
};

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => {
    return localStorage.getItem('boldframe_lang') || 'en';
  });

  const toggleLanguage = () => {
    setLang(prev => {
      const next = prev === 'en' ? 'bn' : 'en';
      localStorage.setItem('boldframe_lang', next);
      return next;
    });
  };

  const t = (key) => {
    return translations[lang]?.[key] || translations.en?.[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
