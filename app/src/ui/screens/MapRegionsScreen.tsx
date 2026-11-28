import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { AppServices } from '../../app/services';
import {
  REGIONS,
  contains,
  searchRegions,
  type InstalledRegion,
  type RegionEntry,
} from '../../maps/regions';
import { currentPosition } from '../../location/gps';
import { Header, PrimaryButton } from '../components';
import { useStyles, useTheme, type Colors } from '../theme';

const size = (bytes?: number) =>
  bytes === undefined
    ? ''
    : bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(1)} Go`
    : `${Math.max(1, Math.round(bytes / 1e6))} Mo`;

export function MapRegionsScreen({
  s,
  back,
}: {
  s: AppServices;
  back: () => void;
}) {
  const { ui, colors, scheme } = useTheme();
  const styles = useStyles(makeStyles);
  const [query, setQuery] = useState('');
  const [nearby, setNearby] = useState<RegionEntry[] | null>(null);
  const [locating, setLocating] = useState(false);
  const [installed, setInstalled] = useState<InstalledRegion[]>([]);
  const [busy, setBusy] = useState<{ id: string; progress: number } | null>(
    null,
  );

  const refresh = useCallback(() => s.maps.installed().then(setInstalled), [s]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const have = useMemo(() => new Set(installed.map(r => r.id)), [installed]);
  const list = useMemo(
    () => searchRegions(query, nearby ?? REGIONS),
    [query, nearby],
  );

  const aroundMe = async () => {
    setLocating(true);
    try {
      const p = await currentPosition();
      setNearby(REGIONS.filter(r => contains(r.bbox, p.latitude, p.longitude)));
      setQuery('');
    } catch (err) {
      Alert.alert(
        'Position indisponible',
        String((err as Error).message ?? err),
      );
    } finally {
      setLocating(false);
    }
  };

  const download = (r: RegionEntry) =>
    Alert.alert(
      `Télécharger ${r.name} ?`,
      `${
        r.bytes !== undefined ? `${size(r.bytes)} à télécharger. ` : ''
      }Préfère le Wi-Fi et garde l’application ouverte.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Télécharger',
          onPress: async () => {
            setBusy({ id: r.id, progress: 0 });
            try {
              await s.maps.install(r, p => setBusy({ id: r.id, progress: p }));
              await refresh();
            } catch (err) {
              const msg = String((err as Error).message ?? err);
              Alert.alert(
                'Téléchargement interrompu',
                msg.includes('404')
                  ? 'Cette carte n’est pas encore disponible au téléchargement.'
                  : `Vérifie ta connexion puis réessaie. (${msg})`,
              );
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );

  const remove = (r: RegionEntry) =>
    Alert.alert(`Supprimer la carte ${r.name} ?`, undefined, [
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

  return (
    <View style={ui.screen}>
      <Header title="Cartes hors ligne" onBack={back} />
      <Text style={ui.muted}>
        Une carte par département, à télécharger avant de partir. Elle marche
        ensuite sans réseau.
      </Text>
      <View style={ui.row}>
        <TextInput
          style={[ui.input, styles.flex]}
          value={query}
          onChangeText={setQuery}
          placeholder="Département ou numéro"
          placeholderTextColor={colors.placeholder}
          keyboardAppearance={scheme}
          autoCorrect={false}
        />
        {nearby ? (
          <PrimaryButton
            title="Tous"
            kind="secondary"
            onPress={() => setNearby(null)}
          />
        ) : (
          <PrimaryButton
            title={locating ? '…' : 'Autour de moi'}
            kind="secondary"
            disabled={locating}
            onPress={aroundMe}
          />
        )}
      </View>
      <FlatList
        style={styles.flex}
        data={list}
        keyExtractor={r => r.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={ui.muted}>
            {nearby ? 'Aucun département autour de toi.' : 'Aucun résultat.'}
          </Text>
        }
        ListFooterComponent={
          <Text style={ui.muted}>Données © OpenStreetMap (licence ODbL).</Text>
        }
        renderItem={({ item: r }) => {
          const current = busy?.id === r.id;
          const isInstalled = have.has(r.id);
          return (
            <View style={[ui.card, ui.row]}>
              <Text style={styles.code}>{r.code}</Text>
              <View style={styles.flex}>
                <Text style={ui.body}>{r.name}</Text>
                <Text style={ui.muted}>
                  {current
                    ? `Téléchargement… ${Math.round(
                        (busy?.progress ?? 0) * 100,
                      )} %`
                    : [isInstalled ? 'Sur ce téléphone' : '', size(r.bytes)]
                        .filter(Boolean)
                        .join(' · ')}
                </Text>
              </View>
              {isInstalled ? (
                <PrimaryButton
                  title="Supprimer"
                  kind="secondary"
                  disabled={busy !== null}
                  onPress={() => remove(r)}
                />
              ) : (
                <PrimaryButton
                  title="Télécharger"
                  disabled={busy !== null}
                  onPress={() => download(r)}
                />
              )}
            </View>
          );
        }}
      />
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    list: { gap: 8, paddingBottom: 24 },
    code: {
      width: 30,
      fontSize: 15,
      fontWeight: '700',
      color: c.accent,
      fontVariant: ['tabular-nums'],
    },
  });
