/**
 * Normalizes a phone number for WhatsApp links.
 * If the number is 9 digits and starts with 9, it prepends '51' (Peru) by default.
 * Removes any non-numeric characters.
 */
export const normalizePhoneForWhatsApp = (phone: string): string => {
  if (!phone) return "";
  
  // Remove all non-numeric characters
  let clean = phone.replace(/[^0-9]/g, "");
  
  // If it's a standard 9-digit Peruvian cell phone starting with 9, prepend 51
  if (clean.length === 9 && clean.startsWith("9")) {
    return "51" + clean;
  }
  
  return clean;
};

/**
 * Generates a WhatsApp URL (app or web fallback).
 */
export const getWhatsAppUrl = (phone: string, message: string = "") => {
  const normalizedPhone = normalizePhoneForWhatsApp(phone);
  const encodedMsg = encodeURIComponent(message);
  
  return {
    appUrl: `whatsapp://send?phone=${normalizedPhone}&text=${encodedMsg}`,
    webUrl: `https://api.whatsapp.com/send?phone=${normalizedPhone}&text=${encodedMsg}`
  };
};
