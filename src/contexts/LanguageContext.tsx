import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Language = 'es' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  t: (key: string) => string;
}

const translations: any = {
  es: {
    // General
    settings: "Configuración",
    profile: "Mi Perfil",
    theme: "Tema y Apariencia",
    language: "Idioma",
    security: "Seguridad y PIN",
    sync: "Sincronización",
    logout: "Cerrar Sesión",
    edit: "Editar",
    save: "Guardar",
    cancel: "Cancelar",
    success: "¡Éxito!",
    error: "Error",
    loading: "Cargando...",
    
    // Settings specific
    appearance_sub: "Claro, Oscuro y Sistema",
    language_sub: "Selecciona tu idioma",
    security_sub: "Bloqueo de aplicación",
    sync_sub: "Refrescar datos de la nube",
    account: "Cuenta",
    system: "Sistema",
    membership_support: "Membresía y Soporte",
    membership_sub: "Ver planes Pro o ayuda",
    notifications: "Notificaciones",
    notifications_sub: "Alertas inteligentes",
    customize_menu: "Personalizar Menú",
    customize_sub: "Elige tus pestañas",
    database: "Base de Datos",
    database_sub: "Excel y JSON",
    about: "Acerca de",
    version: "Versión 1.0.0 (Nativa)",
    
    // Dashboard
    monthly_summary: "Resumen Mensual",
    active_loans: "Préstamos Activos",
    total_collected: "Total Cobrado",
    pending_today: "Pendiente Hoy",
    quick_actions: "Acciones Rápidas",
    new_loan: "Nuevo Préstamo",
    view_all: "Ver Todo",
    total_balance: "SALDO REAL TOTAL",
    remaining: "RESTANTE",
    profit: "GANANCIA",
    capital: "CAPITAL",
    collected: "RECOGIDO",
    clients_label: "CLIENTES",
    client_portfolio: "Cartera de Clientes",
    overdue_label: "ATRASADO",
    payment_today: "COBRO HOY",
  },
  en: {
    // General
    settings: "Settings",
    profile: "My Profile",
    theme: "Theme & Appearance",
    language: "Language",
    security: "Security & PIN",
    sync: "Synchronization",
    logout: "Log Out",
    edit: "Edit",
    save: "Save",
    cancel: "Cancel",
    success: "Success!",
    error: "Error",
    loading: "Loading...",

    // Settings specific
    appearance_sub: "Light, Dark and System",
    language_sub: "Select your language",
    security_sub: "App lock settings",
    sync_sub: "Refresh cloud data",
    account: "Account",
    system: "System",
    membership_support: "Membership & Support",
    membership_sub: "Pro plans or help",
    notifications: "Notifications",
    notifications_sub: "Smart alerts",
    customize_menu: "Customize Menu",
    customize_sub: "Choose your tabs",
    database: "Database",
    database_sub: "Excel & JSON",
    about: "About",
    version: "Version 1.0.0 (Native)",

    // Dashboard
    monthly_summary: "Monthly Summary",
    active_loans: "Active Loans",
    total_collected: "Total Collected",
    pending_today: "Pending Today",
    quick_actions: "Quick Actions",
    new_loan: "New Loan",
    view_all: "View All",
    total_balance: "TOTAL REAL BALANCE",
    remaining: "REMAINING",
    profit: "PROFIT",
    capital: "CAPITAL",
    collected: "COLLECTED",
    clients_label: "CLIENTS",
    client_portfolio: "Client Portfolio",
    overdue_label: "OVERDUE",
    payment_today: "COLLECT TODAY",
  }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLangState] = useState<Language>('es');

  useEffect(() => {
    const loadLanguage = async () => {
      const saved = await AsyncStorage.getItem('userLanguage');
      if (saved === 'es' || saved === 'en') {
        setLangState(saved);
      }
    };
    loadLanguage();
  }, []);

  const setLanguage = async (lang: Language) => {
    setLangState(lang);
    await AsyncStorage.setItem('userLanguage', lang);
  };

  const t = (key: string) => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
};
