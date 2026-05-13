import { NativeModules } from "react-native";

const { WhatsAppShare } = NativeModules;

/**
 * Share an image file directly to a specific WhatsApp contact.
 * @param imagePath  Local file path (from captureRef / react-native-view-shot)
 * @param phone      Phone with country code, digits only (e.g. "51987654321")
 * @param useWaBusiness  Try WhatsApp Business first (default true)
 */
export const shareImageToWhatsApp = async (
  imagePath: string,
  phone: string,
  useWaBusiness: boolean = true
): Promise<void> => {
  if (!WhatsAppShare) {
    throw new Error("WhatsAppShare native module not available");
  }
  return WhatsAppShare.shareImageToContact(imagePath, phone, useWaBusiness);
};
