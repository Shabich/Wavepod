/**
 * @format
 */

import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppRoot } from './src/app/AppRoot';
import { ThemeProvider, useTheme } from './src/ui/theme';

function App() {
  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <ThemedRoot />
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

function ThemedRoot() {
  const { scheme, colors } = useTheme();
  return (
    <>
      <StatusBar
        barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'}
      />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <AppRoot />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default App;
