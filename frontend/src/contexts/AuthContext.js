// frontend/src/contexts/AuthContext.js
import React, { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthContextProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const storedUser = localStorage.getItem('user');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch (error) {
      console.error('Failed to parse user from localStorage', error);
      return null;
    }
  });

  const updateUser = useCallback((updates) => {
    setUser((prevUser) => {
      const newUser = { ...prevUser, ...updates };
      localStorage.setItem('user', JSON.stringify(newUser));
      return newUser;
    });
  }, []);

  const value = { user, setUser, updateUser };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};