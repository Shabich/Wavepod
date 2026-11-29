import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  LogManager,
  Map,
  Marker,
  type CameraRef,
} from '@maplibre/maplibre-react-native';
import { MapPin, Navigation } from 'lucide-react-native';
import type { AppServices } from '../../app/services';
import type { InstalledRegion } from '../../maps/regions';
import { buildStyle, OSM_ATTRIBUTION } from '../../maps/style';
import { currentPosition } from '../../location/gps';
import {
  distanceLabel,
  distanceMeters,
  encodePosition,
  formatPosition,
  type SharedPosition,
} from '../../location/position';
import type { MapFocus, Navigate, PickTarget } from '../navigation';
import { Header, PrimaryButton } from '../components';
import { useStyles, useTheme, type Colors } from '../theme';

// A label using a script we do not ship glyphs for is drawn without it:
// not worth an error on screen.
LogManager.onLog(e => /glyph range/i.test(e.message));

export function MapScreen({
  s,
  focus,
  pickFor,
  back,
  go,
}: {
  s: AppServices;
  focus?: MapFocus;
  /** Pick mode: the user places a point and sends it to this conversation. */
  pickFor?: PickTarget;
  back: () => void;
  go: Navigate;
}) {
  const { ui, colors, scheme } = useTheme();
  const styles = useStyles(makeStyles);
  const camera = useRef<CameraRef>(null);
  // undefined: still looking; null: no downloaded map covers the place.
  const [region, setRegion] = useState<InstalledRegion | null | undefined>();
  const [me, setMe] = useState<SharedPosition | null>(null);
  const [locating, setLocating] = useState(false);
  const [centerOnMe, setCenterOnMe] = useState(false);
  const [picked, setPicked] = useState<SharedPosition | null>(null);
  const [sending, setSending] = useState(false);

  const sendPicked = async () => {
    if (!pickFor || !picked) return;
    setSending(true);
    try {
      const body = encodePosition(picked);
      if (pickFor.kind === 'contact') await s.engine.sendText(pickFor.id, body);
      else await s.groups.send(pickFor.id, body);
      back();
    } catch (err) {
      Alert.alert('Point non envoyé', String((err as Error).message ?? err));
      setSending(false);
    }
  };

  useEffect(() => {
    const pick = focus
      ? s.maps.regionFor(focus.latitude, focus.longitude)
      : s.maps.installed().then(list => list[0] ?? null);
    pick.then(setRegion).catch(() => setRegion(null));
    // Best effort: offline, the map simply keeps the glyphs it has.
    s.maps.ensureFonts().catch(() => undefined);
  }, [s, focus]);

  const style = useMemo(
    () =>
      region
        ? buildStyle({
            pmtilesPath: region.path,
            fontsDir: s.maps.fontsDir,
            scheme,
          })
        : null,
    [region, s, scheme],
  );

  const locate = async () => {
    setLocating(true);
    try {
      const p = await currentPosition();
      setMe(p);
      const here = await s.maps.regionFor(p.latitude, p.longitude);
      if (!here) {
        Alert.alert(
          'Pas de carte ici',
          'Aucune carte téléchargée ne couvre ta position. Télécharge ce département dans « Cartes hors ligne ».',
        );
        return;
      }
      if (here.id !== region?.id) {
        // The map remounts on the new region, centered on the position.
        setCenterOnMe(true);
        setRegion(here);
        return;
      }
      camera.current?.easeTo({
        center: [p.longitude, p.latitude],
        zoom: 14,
        duration: 600,
      });
    } catch (err) {
      Alert.alert(
        'Position indisponible',
        String((err as Error).message ?? err),
      );
    } finally {
      setLocating(false);
    }
  };

  const title = pickFor ? 'Choisir un point' : focus ? focus.label : 'Carte';

  if (region === undefined) return <View style={ui.screen} />;

  if (!region || !style) {
    return (
      <View style={ui.screen}>
        <Header title={title} onBack={back} />
        {focus && (
          <View style={ui.card}>
            <Text style={ui.heading}>Position reçue</Text>
            <Text style={ui.body}>{formatPosition(focus)}</Text>
          </View>
        )}
        <Text style={ui.body}>
          {focus
            ? 'Aucune carte téléchargée ne couvre cet endroit.'
            : 'Aucune carte téléchargée.'}
        </Text>
        <Text style={ui.muted}>
          Les cartes fonctionnent sans réseau, mais se téléchargent avant de
          partir, en Wi-Fi de préférence.
        </Text>
        <PrimaryButton
          title="Télécharger une région"
          onPress={() => go({ name: 'mapRegions' })}
        />
      </View>
    );
  }

  const [w, south, e, n] = region.bbox;
  const initial =
    centerOnMe && me
      ? { center: [me.longitude, me.latitude] as [number, number], zoom: 14 }
      : focus
      ? {
          center: [focus.longitude, focus.latitude] as [number, number],
          zoom: 14,
        }
      : { bounds: [w, south, e, n] as [number, number, number, number] };

  return (
    <View style={styles.flex}>
      <View style={styles.top}>
        <Header title={title} onBack={back} />
      </View>
      <View style={styles.flex}>
        <Map
          key={region.id}
          style={styles.flex}
          mapStyle={style}
          attribution={false}
          logo={false}
          compass
          scaleBar
          onPress={
            pickFor
              ? ev => {
                  const [lon, lat] = (
                    ev.nativeEvent as { lngLat: [number, number] }
                  ).lngLat;
                  setPicked({ latitude: lat, longitude: lon });
                }
              : undefined
          }
        >
          <Camera
            ref={camera}
            initialViewState={initial}
            maxBounds={[w, south, e, n]}
            maxZoom={region.maxzoom + 3}
          />
          {focus && (
            <Marker
              id="focus"
              lngLat={[focus.longitude, focus.latitude]}
              anchor="bottom"
            >
              <View>
                <MapPin
                  size={36}
                  color={colors.primary}
                  fill={colors.surface}
                />
              </View>
            </Marker>
          )}
          {picked && (
            <Marker
              id="picked"
              lngLat={[picked.longitude, picked.latitude]}
              anchor="bottom"
            >
              <View>
                <MapPin size={36} color={colors.accent} fill={colors.surface} />
              </View>
            </Marker>
          )}
          {me && (
            <Marker id="me" lngLat={[me.longitude, me.latitude]}>
              <View style={styles.meDot} />
            </Marker>
          )}
        </Map>
        <Text style={styles.attribution}>{OSM_ATTRIBUTION}</Text>
      </View>
      <View style={styles.bottom}>
        {pickFor && (
          <>
            <Text style={ui.body}>
              {picked
                ? formatPosition(picked)
                : 'Touche la carte pour placer le point.'}
            </Text>
            <PrimaryButton
              title={sending ? 'Envoi…' : `Envoyer à ${pickFor.name}`}
              disabled={!picked || sending}
              onPress={sendPicked}
            />
          </>
        )}
        {focus && me && (
          <Text style={ui.body}>
            À {distanceLabel(distanceMeters(me, focus))} de toi
          </Text>
        )}
        <View style={ui.row}>
          <Navigation size={18} color={colors.accent} />
          <View style={styles.flex}>
            <PrimaryButton
              title={locating ? 'Recherche GPS…' : 'Ma position'}
              kind="secondary"
              onPress={locate}
              disabled={locating}
            />
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => go({ name: 'mapRegions' })}
          hitSlop={8}
        >
          <Text style={ui.muted}>
            Carte : {region.name} · Gérer les cartes ›
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    top: {
      paddingHorizontal: 16,
      paddingTop: 16,
      backgroundColor: c.background,
    },
    bottom: { padding: 16, gap: 8, backgroundColor: c.background },
    attribution: {
      position: 'absolute',
      right: 6,
      bottom: 6,
      fontSize: 11,
      color: c.text,
      backgroundColor: c.surface,
      paddingHorizontal: 4,
      borderRadius: 4,
      opacity: 0.85,
    },
    meDot: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: c.accent,
      borderWidth: 3,
      borderColor: c.onPrimary,
    },
  });
