import AsyncStorage from "@react-native-async-storage/async-storage";

export const localDb = {
  async save(collection: string, id: string, data: any) {
    const existing = await this.getAllAsObject(collection);
    const updated = { ...existing, [id]: data };
    await AsyncStorage.setItem(collection, JSON.stringify(updated));
  },

  async getAll(collection: string) {
    const data = await AsyncStorage.getItem(collection);
    return data ? Object.values(JSON.parse(data)) : [];
  },

  async getAllAsObject(collection: string) {
    const data = await AsyncStorage.getItem(collection);
    return data ? JSON.parse(data) : {};
  },

  async getById(collection: string, id: string) {
    const obj = await this.getAllAsObject(collection);
    return obj[id] || null;
  },

  async delete(collection: string, id: string) {
    const existing = await this.getAllAsObject(collection);
    if (existing[id]) {
      delete existing[id];
      await AsyncStorage.setItem(collection, JSON.stringify(existing));
    }
  },

  // Specialized methods for Payments
  async addPayment(payment: any) {
    const loanId = payment.loanId;
    const payments = await this.getAllAsObject(`payments_${loanId}`);
    payments[payment.id] = payment;
    await AsyncStorage.setItem(`payments_${loanId}`, JSON.stringify(payments));
  },

  async getPayments(loanId: string) {
    return await this.getAll(`payments_${loanId}`);
  },

  // Photos
  async getPhoto(id: string) {
    return await AsyncStorage.getItem(`photo_${id}`);
  },

  async savePhoto(id: string, base64: string) {
    await AsyncStorage.setItem(`photo_${id}`, base64);
  },

  async deletePhoto(id: string) {
    await AsyncStorage.removeItem(`photo_${id}`);
  },
  
  async saveFullCollection(collection: string, data: any[]) {
    const obj = data.reduce((acc, item) => ({ ...acc, [item.id]: item }), {});
    await AsyncStorage.setItem(collection, JSON.stringify(obj));
  }
};
