import { create } from "zustand";

export const useAppStore = create((set) => ({
  appName: "ChopBox",
  isInitialized: false,
  setInitialized: (isInitialized) => set({ isInitialized }),
}));
