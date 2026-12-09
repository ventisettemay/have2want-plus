import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext({
  user: null,
  login: () => {},
  logout: () => {},
  updateUser: () => {}
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState({
    id: "user_pioneer_001",
    name: "Pioniere Solidale",
    email: "brandoriginalword@gmail.com",
    username: "@pioniere_001",
    category: "CITADINO_PRIVATO",
    trust_rating: 4.9,
    credit_balance: 12.5,
    ad_completed_streak: 3,
    ad_abbuoni_disponibili: 2,
    ad_interrupt_count: 0,
    pi_circuit_suspended_until: null,
    specialist_municipality_cap_verified: true,
    ad_stream_enabled: true
  });

  const login = (userData) => setUser(userData);
  const logout = () => setUser(null);
  const updateUser = (updates) => setUser(prev => ({ ...prev, ...updates }));

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    return {
      user: {
        id: "user_pioneer_001",
        name: "Pioniere Solidale",
        username: "@pioniere_001",
        category: "CITADINO_PRIVATO",
        trust_rating: 4.9,
        credit_balance: 12.5,
        ad_completed_streak: 3,
        ad_abbuoni_disponibili: 2,
        ad_interrupt_count: 0,
        pi_circuit_suspended_until: null,
        specialist_municipality_cap_verified: true,
        ad_stream_enabled: true
      },
      login: () => {},
      logout: () => {},
      updateUser: () => {}
    };
  }
  return context;
}

export default AuthContext;
