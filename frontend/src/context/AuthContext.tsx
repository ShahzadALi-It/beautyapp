import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, UserRole, SavedPaymentCard, UserAddress } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  currentUser: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  login: (email: string, password?: string) => Promise<boolean>;
  register: (email: string, password?: string, firstName?: string, lastName?: string) => Promise<boolean>;
  logout: () => void;
  updateProfile: (updated: Partial<User>) => void;
  addAddress: (address: Omit<UserAddress, 'id'>) => void;
  removeAddress: (addressId: string) => void;
  setDefaultAddress: (addressId: string) => void;
  addSavedCard: (card: Omit<SavedPaymentCard, 'id' | 'createdAt'>) => void;
  removeSavedCard: (cardId: string) => void;
  switchRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    api.getCurrentUser().then(setCurrentUser).catch(() => setCurrentUser(null));
  }, []);

  const login = async (email: string, password = '') => {
    try { setCurrentUser(await api.login(email, password)); return true; } catch { return false; }
  };

  const register = async (email: string, password = '', firstName?: string, lastName?: string) => {
    try { setCurrentUser(await api.register(email, password, firstName, lastName)); return true; } catch { return false; }
  };

  const logout = () => { void api.logout(); setCurrentUser(null); };

  const updateProfile = (updated: Partial<User>) => {
    void api.updateProfile(updated).then(setCurrentUser).catch(() => undefined);
  };

  const updateAddresses = (addresses: UserAddress[]) => updateProfile({ addresses });
  const addAddress = (address: Omit<UserAddress, 'id'>) => {
    if (!currentUser) return;
    const next = [...(currentUser.addresses || []), { ...address, id: `addr_${crypto.randomUUID()}` }];
    updateAddresses(address.isDefault ? next.map((item) => ({ ...item, isDefault: item.id === next.at(-1)?.id })) : next);
  };
  const removeAddress = (addressId: string) => {
    if (currentUser) updateAddresses((currentUser.addresses || []).filter((item) => item.id !== addressId));
  };
  const setDefaultAddress = (addressId: string) => {
    if (currentUser) updateAddresses((currentUser.addresses || []).map((item) => ({ ...item, isDefault: item.id === addressId })));
  };
  const addSavedCard = (card: Omit<SavedPaymentCard, 'id' | 'createdAt'>) => {
    if (!currentUser) return;
    const next = [...(currentUser.savedCards || []), { ...card, id: `card_${crypto.randomUUID()}`, createdAt: new Date().toISOString() }];
    updateProfile({ savedCards: card.isDefault ? next.map((item) => ({ ...item, isDefault: item.id === next.at(-1)?.id })) : next });
  };
  const removeSavedCard = (cardId: string) => {
    if (currentUser) updateProfile({ savedCards: (currentUser.savedCards || []).filter((item) => item.id !== cardId) });
  };
  const switchRole = (newRole: UserRole) => {
    if (currentUser) updateProfile({ role: newRole });
  };

  const role = currentUser?.role || 'customer';
  return (
    <AuthContext.Provider value={{
      currentUser, role, isAuthenticated: !!currentUser,
      isAdmin: role === 'admin' || role === 'manager',
      isStaff: role === 'admin' || role === 'manager' || role === 'staff',
      login, register, logout, updateProfile, addAddress, removeAddress,
      setDefaultAddress, addSavedCard, removeSavedCard, switchRole,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};