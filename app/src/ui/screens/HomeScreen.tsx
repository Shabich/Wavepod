import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AppServices } from '../../app/services';
import type { Contact } from '../../storage/contacts';
import { LinkBanner, Logo, PrimaryButton, ProfileAvatar } from '../components';
import { ProfileService } from '../../profile/service';
import type { Group } from '../../storage/groups';
import { Users } from 'lucide-react-native';
import type { Avatar } from '../../profile/avatar';
import { lastSeenLabel } from '../format';
import { useEngineTick, useLink, useModuleState } from '../hooks';
import type { Navigate } from '../navigation';
import { MetaRepository } from '../../storage/meta';
import { useStyles, useTheme, type Colors } from '../theme';

const MODULE_LABEL = {
  disconnected: 'Aucun module connecté',
  connecting: 'Connexion au module…',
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
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [pending, setPending] = useState<Record<string, number>>({});
  const [steps, setSteps] = useState<{
    name: boolean;
    module: boolean;
    contact: boolean;
  } | null>(null);

  useEffect(() => {
    (async () => {
      const list = await s.engine.contacts.listVisible();
      setContacts(list);
      setGroups(await s.groupsRepo.list());
      const counts: Record<string, number> = {};
      for (const c of list) {
        const msgs = await s.engine.messages.listForContact(c.id, 50);
        counts[c.id] = msgs.filter(
          m =>
            m.direction === 'out' &&
            ['pending', 'sent', 'moduleAck'].includes(m.status),
        ).length;
      }
      setPending(counts);

      // "Pour commencer" until the three steps were done once.
      const meta = new MetaRepository(s.db);
      if ((await meta.get('onboarding_done')) === '1') {
        setSteps(null);
        return;
      }
      const status = await s.modules.status();
      const done = {
        name: (await s.contacts.displayName()) !== '',
        module:
          status !== null &&
          status.firmware !== 'too-old' &&
          status.plan.changes.length === 0,
        contact: list.length > 0,
      };
      if (done.name && done.module && done.contact) {
        await meta.set('onboarding_done', '1');
        setSteps(null);
      } else {
        setSteps(done);
      }
    })();
  }, [s, tick, moduleState, groupsTick]);

  return (
    <View style={ui.screen}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Logo size={44} />
          <Text style={styles.wordmark}>Wavepod</Text>
        </View>
        {me && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mon profil"
            onPress={() => go({ name: 'profile' })}
          >
            <ProfileAvatar avatar={me} size={40} />
          </Pressable>
        )}
      </View>

      <LinkBanner state={link.state} since={link.since} />

      {steps && (
        <View style={ui.card}>
          <Text style={ui.heading}>Pour commencer</Text>
          <Step
            done={steps.name}
            label="Crée ton profil"
            onPress={() => go({ name: 'profile' })}
          />
          <Step
            done={steps.module}
            label="Connecte et configure ton module"
            onPress={() => go({ name: 'module' })}
          />
          <Step
            done={steps.contact}
            label="Ajoute ton premier contact"
            onPress={() => go({ name: 'addContact' })}
          />
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => go({ name: 'module' })}
        style={[ui.card, styles.module]}
      >
        <View style={[styles.dot, moduleState === 'ready' && styles.dotOk]} />
        <View style={styles.flex}>
          <Text style={ui.heading}>
            {link.state === 'reconnecting'
              ? 'Reconnexion au module…'
              : MODULE_LABEL[moduleState]}
          </Text>
          <Text style={ui.muted}>
            {s.moduleName() ?? 'Toucher pour choisir un module'}
          </Text>
        </View>
      </Pressable>

      <View style={[ui.row, styles.actions]}>
        <View style={styles.flex}>
          <PrimaryButton title="Mon QR" onPress={() => go({ name: 'myQr' })} />
        </View>
        <View style={styles.flex}>
          <PrimaryButton
            title="Ajouter"
            kind="secondary"
            onPress={() => go({ name: 'addContact' })}
          />
        </View>
      </View>

      <View style={styles.sectionRow}>
        <Text style={ui.heading}>Groupes</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => go({ name: 'newGroup' })}
          hitSlop={10}
        >
          <Text style={styles.link}>+ Nouveau</Text>
        </Pressable>
      </View>
      {groups.length === 0 ? (
        <Text style={ui.muted}>Aucun groupe pour l’instant.</Text>
      ) : (
        groups.map(g => (
          <Pressable
            key={g.id}
            accessibilityRole="button"
            onPress={() => go({ name: 'group', groupId: g.id })}
            style={({ pressed }) => [
              styles.contact,
              pressed && styles.contactPressed,
            ]}
          >
            <View style={styles.groupIcon}>
              <Users color={colors.onPrimary} size={22} />
            </View>
            <Text style={[ui.body, styles.flex]}>{g.name}</Text>
          </Pressable>
        ))
      )}

      <Text style={ui.heading}>Contacts</Text>
      <FlatList
        data={contacts}
        keyExtractor={c => c.id}
        ListEmptyComponent={
          <Text style={ui.muted}>
            Aucun contact. Montre ton QR à quelqu’un à côté de toi, puis scanne
            le sien.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => go({ name: 'chat', contactId: item.id })}
            style={({ pressed }) => [
              styles.contact,
              pressed && styles.contactPressed,
            ]}
          >
            <ProfileAvatar avatar={ProfileService.avatarOf(item)} />
            <View style={styles.flex}>
              <Text style={ui.body}>
                {item.name}
                {item.verified ? '  ✓' : ''}
              </Text>
              <Text style={ui.muted}>{lastSeenLabel(item.lastSeenAt)}</Text>
            </View>
            {pending[item.id] > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {pending[item.id]} en attente
                </Text>
              </View>
            )}
          </Pressable>
        )}
      />

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={() => go({ name: 'settings' })}
        >
          <Text style={[ui.muted, styles.diag]}>Réglages</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => go({ name: 'map' })}
        >
          <Text style={[ui.muted, styles.diag]}>Carte</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => go({ name: 'mapRegions' })}
        >
          <Text style={[ui.muted, styles.diag]}>Cartes hors ligne</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => go({ name: 'diagnostics' })}
        >
          <Text style={[ui.muted, styles.diag]}>Diagnostic</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Step({
  done,
  label,
  onPress,
}: {
  done: boolean;
  label: string;
  onPress: () => void;
}) {
  const { ui } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={done}>
      <Text style={[ui.body, done && styles.stepDone]}>
        {done ? '✓' : '○'} {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    stepDone: { color: c.textMuted, textDecorationLine: 'line-through' },
    flex: { flex: 1 },
    module: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    dot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: c.border,
    },
    dotOk: { backgroundColor: c.success },
    actions: { gap: 12 },
    sectionRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    link: { color: c.accent, fontSize: 15, fontWeight: '600' },
    groupIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    wordmark: {
      fontSize: 28,
      fontWeight: '800',
      color: c.text,
      letterSpacing: -0.5,
    },
    contact: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 4,
      borderRadius: 14,
    },
    contactPressed: { backgroundColor: c.surface },
    badge: {
      backgroundColor: c.surface,
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    badgeText: { color: c.accentStrong, fontSize: 12, fontWeight: '600' },
    footer: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
    diag: { textAlign: 'center', color: c.textMuted },
  });
