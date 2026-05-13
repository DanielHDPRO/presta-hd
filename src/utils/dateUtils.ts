import { format, parseISO, isValid, parse } from "date-fns";

/**
 * Formatea una fecha (Date, string ISO o timestamp) a 'yyyy-MM-dd'
 */
export const formatDate = (date: Date | string | number | null | undefined): string => {
  if (!date) return "";
  
  try {
    let dateObj: Date;
    if (date instanceof Date) {
      dateObj = date;
    } else if (typeof date === "string") {
      // Intentar split si es ISO para evitar problemas de zona horaria local si solo queremos la fecha
      if (date.includes("T")) {
        return date.split("T")[0];
      }
      dateObj = parseISO(date);
    } else {
      dateObj = new Date(date);
    }

    if (!isValid(dateObj)) return "";
    return format(dateObj, "yyyy-MM-dd");
  } catch (e) {
    console.error("Error formatting date:", e);
    return "";
  }
};

/**
 * Parsea una cadena de fecha a un objeto Date de forma segura
 */
export const parseDate = (dateStr: string | null | undefined): Date | null => {
  if (!dateStr || typeof dateStr !== "string") return null;
  
  try {
    const parsed = parseISO(dateStr);
    return isValid(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

/**
 * Retorna la fecha local de hoy en formato 'yyyy-MM-dd' evitando problemas de zona horaria (ISO)
 */
export const getLocalISODate = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Retorna la fecha de hoy en formato 'yyyy-MM-dd'
 */
export const getTodayStr = (): string => {
  return getLocalISODate();
};

/**
 * Compara si dos fechas son el mismo día (ignorando hora)
 */
export const isSameDayStr = (date1: string, date2: string): boolean => {
  if (!date1 || !date2) return false;
  return date1.substring(0, 10) === date2.substring(0, 10);
};

/**
 * Formatea una fecha a un formato corto legible (ej: 29 abr.)
 */
export const formatShortDate = (date: any): string => {
  if (!date) return "S/F";
  try {
    let d: Date;
    if (date instanceof Date) d = date;
    else if (typeof date === "string") {
      if (date.length === 10 && date.includes("-")) {
        d = new Date(date + "T12:00:00");
      } else {
        d = new Date(date);
      }
    }
    else if (typeof date === "number") d = new Date(date);
    else if (date?.toDate) d = date.toDate();
    else return String(date);
    
    if (isNaN(d.getTime())) return String(date);
    const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    return `${d.getDate()} ${months[d.getMonth()]}.`;
  } catch { return String(date); }
};
