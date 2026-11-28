import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { MapPin } from 'lucide-react-native';
import {
  formatPosition,
  parsePosition,
  type SharedPosition,
} from '../../location/position';
import { useStyles, useTheme, type Colors } from '../theme';

/** Content of a message bubble holding a shared position. */
export function PositionBubble({
  position,
  mine,
  onOpen,
}: {
  position: SharedPosition;
  mine: boolean;
  onOpen: () => void;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const text = mine ? styles.mine : styles.theirs;
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} hitSlop={6}>
      <View style={styles.row}>
        <MapPin size={18} color={mine ? colors.onPrimary : colors.text} />
        <Text style={[styles.title, text]}>Position partagée</Text>
      </View>
      <Text style={[styles.coords, text]}>{formatPosition(position)}</Text>
      {position.accuracy !== undefined && (
        <Text style={[styles.coords, text]}>
          précision ± {Math.round(position.accuracy)} m
        </Text>
      )}
      <Text style={[styles.open, text]}>Voir sur la carte ›</Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    title: { fontSize: 15, fontWeight: '600' },
    coords: { fontSize: 13, marginTop: 2, fontVariant: ['tabular-nums'] },
    open: { fontSize: 13, marginTop: 6, fontWeight: '600' },
    mine: { color: c.onPrimary },
    theirs: { color: c.text },
  });

/** A message body: plain text, or a position card when it is a shared position. */
export function MessageContent({
  body,
  mine,
  textStyle,
  onOpenPosition,
}: {
  body: string;
  mine: boolean;
  textStyle: StyleProp<TextStyle>;
  onOpenPosition: (p: SharedPosition) => void;
}) {
  const pos = parsePosition(body);
  if (!pos) return <Text style={textStyle}>{body}</Text>;
  return (
    <PositionBubble
      position={pos}
      mine={mine}
      onOpen={() => onOpenPosition(pos)}
    />
  );
}
