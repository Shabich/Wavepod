/**
 * Startup: loads the identity and opens the encrypted database before showing the app.
 * On a BootstrapError the user can reset (old data is unreadable without the keys).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BootstrapError,
  bootstrap,
  resetAll,
  type Bootstrapped,
} from '../storage/bootstrap';
import { KeychainSecretStore, OpSqliteFactory } from '../storage/native';
import { AppNavigator } from '../ui/AppNavigator';
import { useStyles, type Colors } from '../ui/theme';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; app: Bootstrapped }
  | { kind: 'error'; error: string; recoverable: boolean };

const secrets = new KeychainSecretStore();
const files = new OpSqliteFactory();

export function AppRoot() {
  const styles = useStyles(makeStyles);
  const [state, setState] = useState<State>({ kind: 'loading' });

  const start = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      setState({ kind: 'ready', app: await bootstrap(secrets, files) });
    } catch (e) {
      setState({
        kind: 'error',
        error:
          e instanceof BootstrapError
            ? e.kind === 'keys-missing'
              ? 'Les clés de cet appareil sont introuvables : les anciens messages ne peuvent plus être lus.'
              : 'La base locale ne peut pas être déchiffrée.'
            : String(e),
        recoverable: e instanceof BootstrapError,
      });
    }
  }, []);

  useEffect(() => {
    start();
  }, [start]);

  const confirmReset = () =>
    Alert.alert(
      'Repartir de zéro ?',
      'Une nouvelle identité sera créée. Les anciens messages et contacts seront supprimés.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Réinitialiser',
          style: 'destructive',
          onPress: async () => {
            await resetAll(secrets, files);
            start();
          },
        },
      ],
    );

  if (state.kind === 'loading') {
    return <LoadingScreen />;
  }
  if (state.kind === 'error') {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.error}>{state.error}</Text>
          {state.recoverable && (
            <Button title="Repartir de zéro" onPress={confirmReset} />
          )}
        </View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.safe}>
      <AppNavigator identity={state.app.identity} db={state.app.db} />
    </SafeAreaView>
  );
}

/**
 * Full-screen black, continuing the native launch screen (also plain black):
 * "Chargement" with three dots lighting up in turn.
 */
function LoadingScreen() {
  const styles = useStyles(makeStyles);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep(x => (x + 1) % 4), 400);
    return () => clearInterval(t);
  }, []);
  return (
    <View style={styles.launch} accessibilityLabel="Chargement">
      <StatusBar barStyle="light-content" />
      <Text style={styles.launchText}>
        Chargement
        {[1, 2, 3].map(i => (
          <Text key={i} style={i <= step ? undefined : styles.launchDotOff}>
            .
          </Text>
        ))}
      </Text>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      padding: 24,
    },
    error: { color: c.danger, textAlign: 'center' },
    safe: { flex: 1, backgroundColor: c.background },
    launch: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.launchBackground,
    },
    // Hidden dots keep their width: the word does not move while animating.
    launchText: {
      color: c.launchForeground,
      fontSize: 17,
      fontWeight: '500',
      letterSpacing: 0.5,
    },
    launchDotOff: { opacity: 0 },
  });
