// Jest stand-in for @maplibre/maplibre-react-native (native views, ESM build).
const Null = () => null;
module.exports = new Proxy(
  {
    __esModule: true,
    LogManager: { onLog: () => undefined },
    LocationManager: {
      requestPermissions: async () => false,
      getCurrentPosition: async () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    },
  },
  { get: (t, name) => (name in t ? t[name] : Null) },
);
