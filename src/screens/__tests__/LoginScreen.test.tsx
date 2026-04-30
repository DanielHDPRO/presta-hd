import React from "react";
import { render } from "@testing-library/react-native";
import { LoginScreen } from "../LoginScreen";
import { AuthProvider } from "../../contexts/AuthContext";

// Mocking dependencies
jest.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({
    loginWithEmail: jest.fn(),
    loginWithGoogle: jest.fn(),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

jest.mock("lucide-react-native", () => ({
  Mail: "Mail",
  Lock: "Lock",
  Eye: "Eye",
  EyeOff: "EyeOff",
  Chrome: "Chrome",
}));

describe("LoginScreen", () => {
  it("renders correctly", () => {
    const { getByText, getByPlaceholderText } = render(<LoginScreen />);

    expect(getByText("PrestaHD Pro")).toBeTruthy();
    expect(getByPlaceholderText("Email")).toBeTruthy();
    expect(getByPlaceholderText("Contraseña")).toBeTruthy();
  });
});
