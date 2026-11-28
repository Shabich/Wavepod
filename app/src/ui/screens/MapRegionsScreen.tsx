import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { AppServices } from '../../app/services';
import type { Catalog, InstalledRegion, RegionEntry } from '../../maps/regions';
import { Header, PrimaryButton } from '../components';
import { useStyles, useTheme, type Colors } from '../theme';

const mb = (bytes: number) =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(1)} Go`
    : `${Math.round(bytes / 1e6)} Mo`;

export function MapRegionsScreen({
  s,
  back,
}: {
  s: AppServices;
  back: () => void;
}) {
  const { ui, colors, scheme } = useTheme();
  const styles = useStyles(makeStyles);
  const [url, setUrl] = useState('');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [installed, setInstalled] = useState<InstalledRegion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<{ id: string; progress: number } | null>(
    null,
  );

  const refresh = useCallback(() => s.maps.installed().then(setInstalled), [s]);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setCatalog(await s.maps.fetchCatalog());
    } catch (e) {
      setCatalog(null);
      setError(
        String((e as Error).message) === 'no catalog configured'
          ? 'Indique l’adresse du catalogue de cartes.'
          : `Catalogue injoignable : ${String((e as Error).message ?? e)}`,
      );
    } finally {
      setLoading(false);
    }
  }, [s]);

  useEffect(() => {
    refresh();
    s.maps.catalogUrl().then(u => {
      setUrl(u);
      if (u) load();
    });
  }, [s, refresh, load]);

  const download = (r: RegionEntry) => {
    if (!catalog) return;
    Alert.alert(
      `Télécharger ${r.name} ?`,
      `${mb(r.bytes)} à télécharger. Préfère le Wi-Fi.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Télécharger',
          onPress: async () => {
            setBusy({ id: r.id, progress: 0 });
            try {
              await s.maps.install(catalog, r, p =>
                setBusy({ id: r.id, progress: p }),
              );
              await refresh();
            } catch (e) {
              Alert.alert(
                'Téléchargement interrompu',
                String((e as Error).message ?? e),
              );
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  };

  const remove = (r: InstalledRegion) =>
    Alert.alert(`Supprimer ${r.name} ?`, `Libère ${mb(r.bytes)}.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await s.maps.remove(r.id);
          await refresh();
        },
      },
    ]);

  const have = new Set(installed.map(r => r.id));

  return (
    <View style={ui.screen}>
      <Header title="Cartes hors ligne" onBack={back} />
      <ScrollView contentContainerStyle={styles.list}>
        <Text style={ui.heading}>Sur ce téléphone</Text>
        {installed.length === 0 ? (
          <Text style={ui.muted}>Aucune région téléchargée.</Text>
        ) : (
          installed.map(r => (
            <View key={r.id} style={[ui.card, ui.row]}>
              <View style={styles.flex}>
                <Text style={ui.body}>{r.name}</Text>
                <Text style={ui.muted}>
                  {mb(r.bytes)}
                  {r.updated ? ` · données du ${r.updated}` : ''}
                </Text>
              </View>
              <PrimaryButton
                title="Supprimer"
                kind="secondary"
                onPress={() => remove(r)}
              />
            </View>
          ))
        )}

        <Text style={ui.heading}>Régions disponibles</Text>
        <View style={ui.row}>
          <TextInput
            style={[ui.input, styles.flex]}
            value={url}
            onChangeText={setUrl}
            placeholder="Adresse du catalogue (https://…/catalog.json)"
            placeholderTextColor={colors.placeholder}
            keyboardAppearance={scheme}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <PrimaryButton
            title={loading ? '…' : 'Charger'}
            disabled={loading || !url.trim()}
            onPress={async () => {
              await s.maps.setCatalogUrl(url);
              await load();
            }}
          />
        </View>
        {error && <Text style={ui.error}>{error}</Text>}
        {catalog?.regions.map(r => {
          const current = busy?.id === r.id;
          return (
            <View key={r.id} style={[ui.card, ui.row]}>
              <View style={styles.flex}>
                <Text style={ui.body}>{r.name}</Text>
                <Text style={ui.muted}>
                  {current
                    ? `Téléchargement… ${Math.round(
                        (busy?.progress ?? 0) * 100,
                      )} %`
                    : `${mb(r.bytes)}${have.has(r.id) ? ' · installée' : ''}`}
                </Text>
              </View>
              <PrimaryButton
                title={have.has(r.id) ? 'Mettre à jour' : 'Télécharger'}
                kind={have.has(r.id) ? 'secondary' : 'primary'}
                disabled={busy !== null}
                onPress={() => download(r)}
              />
            </View>
          );
        })}
        <Text style={ui.muted}>
          Données © OpenStreetMap (licence ODbL). Garde l’application ouverte
          pendant le téléchargement.
        </Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (_c: Colors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    list: { gap: 10, paddingBottom: 24 },
  });
