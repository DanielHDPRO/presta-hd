import AsyncStorage from "@react-native-async-storage/async-storage";

export const localDb = {
  async save(collection: string, id: string, data: any) {
    const existing = await this.getAll(collection);
    const updated = { ...existing, [id]: data };
    await AsyncStorage.setItem(collection, JSON.stringify(updated));
  },

  async getAll(collection: string) {
    const data = await AsyncStorage.getItem(collection);
    return data ? Object.values(JSON.parse(data)) : [];
  },

  async saveAll(collection: string, dataArray: any[]) {
    const dataObj = dataArray.reduce(
      (acc, item) => ({ ...acc, [item.id]: item }),
      {},
    );
    await AsyncStorage.setItem(collection, JSON.stringify(dataObj));
  },

  async getPhoto(id: string) {
    return await AsyncStorage.getItem(`photo_${id}`);
  },

  async savePhoto(id: string, base64: string) {
    await AsyncStorage.setItem(`photo_${id}`, base64);
  },

  async deletePhoto(id: string) {
    await AsyncStorage.removeItem(`photo_${id}`);
  },
};
