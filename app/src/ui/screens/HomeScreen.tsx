import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Map as MapIcon, Plus, Settings, Users } from 'lucide-react-native';
import type { AppServices } from '../../app/services';
import type { Contact } from '../../storage/contacts';
import { ME } from '../../storage/groups';
import { ProfileService } from '../../profile/service';
import type { Avatar } from '../../profile/avatar';
import { LinkBanner, PrimaryButton, ProfileAvatar } from '../components';
import { shortDateLabel } from '../format';
import { useEngineTick, useLink, useModuleState } from '../hooks';
import { buildInbox, type InboxRow, type Last } from '../inbox';
import type { Navigate } from '../navigation';
import { useStyles, useTheme, type Colors } from '../theme';

const MODULE_LABEL = {
  disconnected: 'Aucun module',
  connecting: 'Connexion…',
  syncing: 'Synchronisation…',
  ready: 'Module connecté',
} as const;

export function HomeScreen({ s, go }: { s: AppServices; go: Navigate }) {
  const { ui, colors } = useTheme();
  const styles = useStyles(makeStyles);
  const tick = useEngineTick(s);
  const moduleState = useModuleState(s);
  const link = useLink(s);
  const [groupsTick, setGroupsTick] = useState(0);
  useEffect(() => s.groups.onChange(() => setGroupsTick(t => t + 1)), [s]);
  const [me, setMe] = useState<Avatar | null>(null);
  useEffect(() => {
    const load = () => s.profile.get().then(p => setMe(p.avatar));
    load();
    return s.profile.onChange(load);
  }, [s]);
  const [contacts, setContacts] = useState<Map<string, Contact>>(new Map());
  const [rows, setRows] = useState<InboxRow[] | null>(null);

  useEffect(() => {
    (async () => {
      const list = await s.engine.contacts.listVisible();
      const byId = new Map(list.map(c => [c.id, c]));
      const groups = await s.groupsRepo.list();
      const lastByContact: Record<string, Last> = {};
      const pending: Record<string, number> = {};
      for (const c of list) {
        const msgs = await s.engine.messages.listForContact(c.id, 50);
        const last = msgs[msgs.length - 1];
        if (last) {
          lastByContact[c.id] = {
            body: last.body,
            createdAt: last.createdAt,
            from: last.direction === 'out' ? 'me' : null,
          };
        }
        pending[c.id] = msgs.filter(
          m =>
            m.direction === 'out' &&
            ['pending', 'sent', 'moduleAck'].includes(m.status),
        ).length;
      }
      const lastByGroup: Record<string, Last> = {};
      for (const g of groups) {
        const [last] = await s.groupsRepo.messages(g.id, 1);
        if (last) {
          lastByGroup[g.id] = {
            body: last.body,
            createdAt: last.createdAt,
            from:
              last.sender === ME
                ? 'me'
                : byId.get(last.sender)?.name ?? 'Membre',
          };
        }
      }
      setContacts(byId);
      setRows(
        buildInbox({
          contacts: list,
          groups,
          lastByContact,
          lastByGroup,
          pending,
        }),
      );
    })();
  }, [s, tick, moduleState, groupsTick]);

  const create = () =>
    Alert.alert('Nouveau', undefined, [
      { text: 'Ajouter un contact', onPress: () => go({ name: 'addContact' }) },
      { text: 'Montrer mon QR code', onPress: () => go({ name: 'myQr' }) },
      { text: 'Créer un groupe', onPress: () => go({ name: 'newGroup' }) },
      { text: 'Annuler', style: 'cancel' },
    ]);

  const ready = moduleState === 'ready';

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Module radio"
            onPress={() => go({ name: 'module' })}
            style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
          >
            <View style={[styles.dot, ready && styles.dotOk]} />
            <Text style={styles.pillText} numberOfLines={1}>
              {link.state === 'reconnecting'
                ? 'Reconnexion…'
                : ready
                ? s.moduleName() ?? MODULE_LABEL.ready
                : MODULE_LABEL[moduleState]}
            </Text>
          </Pressable>
          {me && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mon profil"
              onPress={() => go({ name: 'profile' })}
              hitSlop={8}
            >
              <ProfileAvatar avatar={me} size={40} />
            </Pressable>
          )}
        </View>
        <Text style={ui.title}>Messages</Text>
        <LinkBanner state={link.state} since={link.since} />
      </View>

      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.list}
        data={rows ?? []}
        keyExtractor={r => `${r.kind}:${r.id}`}
        ListEmptyComponent={
          rows ? (
            <View style={[ui.card, styles.empty]}>
              <Text style={ui.heading}>Aucune conversation</Text>
              <Text style={ui.muted}>
                Pour ajouter quelqu’un, mettez-vous côte à côte : l’un montre
                son QR code, l’autre le scanne.
              </Text>
              <View style={[ui.row, styles.emptyActions]}>
                <View style={styles.flex}>
                  <PrimaryButton
                    title="Mon QR"
                    onPress={() => go({ name: 'myQr' })}
                  />
                </View>
                <View style={styles.flex}>
                  <PrimaryButton
                    title="Scanner"
                    kind="secondary"
                    onPress={() => go({ name: 'addContact' })}
                  />
                </View>
              </View>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const contact =
            item.kind === 'contact' ? contacts.get(item.id) : undefined;
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                go(
                  item.kind === 'group'
                    ? { name: 'group', groupId: item.id }
                    : { name: 'chat', contactId: item.id },
                )
              }
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              {contact ? (
                <ProfileAvatar
                  avatar={ProfileService.avatarOf(contact)}
                  size={48}
                />
              ) : (
                <View style={styles.groupIcon}>
                  <Users color={colors.onPrimary} size={24} />
                </View>
              )}
              <View style={styles.flex}>
                <View style={styles.line}>
                  <Text style={[ui.heading, styles.flex]} numberOfLines={1}>
                    {item.name}
                    {contact?.verified ? ' ✓' : ''}
                  </Text>
                  {item.lastAt !== null && (
                    <Text style={ui.muted}>{shortDateLabel(item.lastAt)}</Text>
                  )}
                </View>
                <View style={styles.line}>
                  <Text style={[ui.muted, styles.flex]} numberOfLines={1}>
                    {item.preview ??
                      (item.kind === 'group'
                        ? 'Nouveau groupe'
                        : 'Pas encore de message')}
                  </Text>
                  {item.pending > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {item.pending} en attente
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          );
        }}
      />

      <View style={styles.bar}>
        <BarItem
          label="Carte"
          onPress={() => go({ name: 'map' })}
          icon={<MapIcon size={24} color={colors.accent} />}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Nouveau contact ou groupe"
          onPress={create}
          style={({ pressed }) => [styles.plus, pressed && styles.plusPressed]}
        >
          <Plus size={30} color={colors.onPrimary} />
        </Pressable>
        <BarItem
          label="Réglages"
          onPress={() => go({ name: 'settings' })}
          icon={<Settings size={24} color={colors.accent} />}
        />
      </View>
    </View>
  );
}

function BarItem({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.barItem}
      hitSlop={8}
    >
      {icon}
      <Text style={styles.barLabel}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.background },
    flex: { flex: 1 },
    top: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexShrink: 1,
      backgroundColor: c.surface,
      borderRadius: 18,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    pillText: { color: c.text, fontSize: 14, fontWeight: '600' },
    dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.border },
    dotOk: { backgroundColor: c.success },
    pressed: { backgroundColor: c.surface, opacity: 0.8 },
    list: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 16 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 14,
    },
    line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    groupIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badge: {
      backgroundColor: c.surface,
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    badgeText: { color: c.accentStrong, fontSize: 12, fontWeight: '600' },
    empty: { marginHorizontal: 8, marginTop: 8, gap: 10 },
    emptyActions: { gap: 12, marginTop: 4 },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingTop: 8,
      paddingBottom: 4,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.border,
      backgroundColor: c.background,
    },
    barItem: { alignItems: 'center', gap: 2, minWidth: 72 },
    barLabel: { color: c.accent, fontSize: 12, fontWeight: '600' },
    plus: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: -20,
    },
    plusPressed: { backgroundColor: c.primaryPressed },
  });
