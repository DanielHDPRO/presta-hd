import React, { createContext, useContext, useState, useCallback } from "react";
import { CustomAlert, AlertType, AlertButton } from "../components/CustomAlert";

interface AlertOptions {
  title: string;
  message: string;
  type?: AlertType;
  /** Simple confirm callback (renders Confirmar / Cancelar buttons) */
  onConfirm?: () => void;
  /** Multi-button mode — overrides onConfirm */
  buttons?: AlertButton[];
}

interface AlertContextType {
  showAlert: (options: AlertOptions) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visible, setVisible] = useState(false);
  const [options, setOptions] = useState<AlertOptions>({
    title: "",
    message: "",
    type: "info",
  });

  const showAlert = useCallback((opts: AlertOptions) => {
    setOptions(opts);
    setVisible(true);
  }, []);

  const hideAlert = useCallback(() => {
    setVisible(false);
  }, []);

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}
      <CustomAlert
        visible={visible}
        title={options.title}
        message={options.message}
        type={options.type}
        buttons={options.buttons}
        onConfirm={
          options.onConfirm
            ? () => {
                options.onConfirm?.();
                hideAlert();
              }
            : undefined
        }
        onClose={hideAlert}
      />
    </AlertContext.Provider>
  );
};

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error("useAlert must be used within an AlertProvider");
  }
  return context;
};
