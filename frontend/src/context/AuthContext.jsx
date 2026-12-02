import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext();

const STORAGE_KEY_USER = 'boldframe_customer_user';
const STORAGE_KEY_ORDERS = 'boldframe_customer_orders';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_USER);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [userOrders, setUserOrders] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ORDERS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('signin'); // 'signin' | 'signup' | 'profile'

  // Persist user
  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
      } else {
        localStorage.removeItem(STORAGE_KEY_USER);
      }
    } catch (e) {
      console.warn('Failed to persist user to localStorage', e);
    }
  }, [user]);

  // Persist user orders
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(userOrders));
    } catch (e) {
      console.warn('Failed to persist user orders to localStorage', e);
    }
  }, [userOrders]);

  const openAuthModal = (mode = 'signin') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  // Sign up with Name, Phone/Email, Password
  const signupWithEmail = async (name, emailOrPhone, password) => {
    const isEmail = emailOrPhone.includes('@');
    const newUser = {
      id: `usr_${Date.now()}`,
      name: name.trim(),
      email: isEmail ? emailOrPhone.trim().toLowerCase() : '',
      phone: isEmail ? '' : emailOrPhone.replace(/\D/g, ''),
      provider: 'credentials',
      district: 'Dhaka',
      address: '',
      createdAt: new Date().toISOString()
    };

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, emailOrPhone, password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to create profile');
    }

    const savedUser = data.user ? { ...newUser, ...data.user } : newUser;
    setUser(savedUser);
    return savedUser;
  };

  // Sign in with Phone/Email, Password
  const loginWithEmail = async (emailOrPhone, password) => {
    const isEmail = emailOrPhone.includes('@');
    const existing = user && ((isEmail && user.email === emailOrPhone.toLowerCase()) || (!isEmail && user.phone === emailOrPhone.replace(/\D/g, '')));
    
    let loggedUser = existing ? user : {
      id: `usr_${Date.now()}`,
      name: emailOrPhone.split('@')[0] || 'Customer',
      email: isEmail ? emailOrPhone.trim().toLowerCase() : '',
      phone: isEmail ? '' : emailOrPhone.replace(/\D/g, ''),
      provider: 'credentials',
      district: 'Dhaka',
      address: '',
      createdAt: new Date().toISOString()
    };

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrPhone, password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Invalid email/phone or password');
    }

    if (data.user) {
      loggedUser = { ...loggedUser, ...data.user };
    }

    setUser(loggedUser);
    return loggedUser;
  };

  // Google Social Sign In / Sign Up
  const loginWithGoogle = async (googleData = null) => {
    let cleanName = googleData?.name?.trim() || '';
    let cleanEmail = googleData?.email?.trim() || '';
    if (!cleanEmail && googleData?.emailOrPhone?.includes('@')) {
      cleanEmail = googleData.emailOrPhone.trim();
    }
    if (!cleanName && cleanEmail) {
      const prefix = cleanEmail.split('@')[0];
      cleanName = prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
    if (!cleanName) {
      cleanName = 'Google User';
    }

    const googleUser = {
      id: googleData?.id || `usr_g_${Date.now()}`,
      name: cleanName,
      email: cleanEmail || 'google.user@gmail.com',
      phone: googleData?.phone || '',
      provider: 'google',
      avatar: googleData?.avatar || null,
      district: googleData?.district || 'Dhaka',
      address: googleData?.address || '',
      createdAt: googleData?.createdAt || new Date().toISOString()
    };

    try {
      const res = await fetch('/api/auth/social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(googleUser)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          Object.assign(googleUser, data.user);
        }
      }
    } catch (err) {
      // offline fallback
    }

    setUser(googleUser);
    return googleUser;
  };

  // Facebook Social Sign In / Sign Up
  const loginWithFacebook = async (facebookData = null) => {
    let cleanName = facebookData?.name?.trim() || '';
    let cleanEmail = facebookData?.email?.trim() || '';
    let cleanPhone = facebookData?.phone?.trim() || '';
    if (!cleanName && cleanEmail) {
      const prefix = cleanEmail.split('@')[0];
      cleanName = prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
    if (!cleanName && cleanPhone) {
      cleanName = `FB User ${cleanPhone.slice(-4)}`;
    }
    if (!cleanName) {
      cleanName = 'Facebook User';
    }

    const fbUser = {
      id: facebookData?.id || `usr_fb_${Date.now()}`,
      name: cleanName,
      email: cleanEmail || '',
      phone: cleanPhone || '',
      provider: 'facebook',
      avatar: facebookData?.avatar || null,
      district: facebookData?.district || 'Dhaka',
      address: facebookData?.address || '',
      createdAt: facebookData?.createdAt || new Date().toISOString()
    };

    try {
      const res = await fetch('/api/auth/social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fbUser)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          Object.assign(fbUser, data.user);
        }
      }
    } catch (err) {
      // offline fallback
    }

    setUser(fbUser);
    return fbUser;
  };

  const logout = () => {
    setUser(null);
  };

  const updateProfile = (updatedFields) => {
    setUser(prev => prev ? { ...prev, ...updatedFields } : null);
  };

  const addOrderToUser = (order) => {
    setUserOrders(prev => [order, ...prev]);
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: Boolean(user),
      userOrders,
      isAuthModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      signupWithEmail,
      loginWithEmail,
      loginWithGoogle,
      loginWithFacebook,
      logout,
      updateProfile,
      addOrderToUser
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
