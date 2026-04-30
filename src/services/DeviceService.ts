import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";

const DEVICE_ID_KEY = "prestahd_device_id";

export const getDeviceId = async (): Promise<string> => {
  try {
    let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
    
    if (!deviceId) {
      // Generate a unique ID if it doesn't exist
      // We can use a combination of device info and a random string
      const randomPart = Math.random().toString(36).substring(2, 15);
      const devicePart = Device.modelName?.replace(/\s/g, "") || "UnknownDevice";
      deviceId = `${devicePart}_${randomPart}`;
      
      await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
    
    return deviceId;
  } catch (error) {
    console.error("Error getting device ID:", error);
    return "fallback_device_id";
  }
};
