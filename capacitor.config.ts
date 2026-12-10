import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ai.ml.rafiq",
  appName: "رفيق",
  webDir: "out",
  android: {
    allowMixedContent: false,
    backgroundColor: "#F7F5EF",
    adjustMarginsForEdgeToEdge: "auto",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
